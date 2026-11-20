import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import Student from '../models/Student.js';
import { COOKIE_NAME } from '../middleware/auth.js';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const cookieOptions = () => ({
  httpOnly: true,
  sameSite: 'lax',
  secure: process.env.NODE_ENV === 'production',
  maxAge: 7 * 24 * 60 * 60 * 1000,
});

const issueToken = (res, student) => {
  const token = jwt.sign({ id: student._id }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });
  res.cookie(COOKIE_NAME, token, cookieOptions());
};

const publicStudent = (s) => ({
  id: s._id,
  name: s.name,
  usn: s.usn,
  email: s.email,
  department: s.department,
  semester: s.semester,
  createdAt: s.createdAt,
});

export async function register(req, res) {
  const { name, usn, email, department, semester, password, confirmPassword } = req.body || {};
  const errors = {};

  if (!name?.trim()) errors.name = 'Enter your full name.';
  if (!usn?.trim()) errors.usn = 'Enter your USN.';
  if (!email || !EMAIL_RE.test(email)) errors.email = 'Enter a valid college email.';
  if (!department?.trim()) errors.department = 'Enter your department.';
  const sem = Number(semester);
  if (!Number.isInteger(sem) || sem < 1 || sem > 12) errors.semester = 'Semester must be between 1 and 12.';
  if (!password || password.length < 8) errors.password = 'Password must be at least 8 characters.';
  else if (!/[A-Za-z]/.test(password) || !/\d/.test(password))
    errors.password = 'Password must include a letter and a number.';
  if (password !== confirmPassword) errors.confirmPassword = 'Passwords do not match.';

  if (Object.keys(errors).length)
    return res.status(400).json({ message: 'Please fix the highlighted fields.', errors });

  const normEmail = email.trim().toLowerCase();
  const normUsn = usn.trim().toUpperCase();

  const existing = await Student.findOne({ $or: [{ email: normEmail }, { usn: normUsn }] });
  if (existing) {
    const field = existing.email === normEmail ? 'email' : 'usn';
    return res.status(409).json({
      message: 'An account with these details already exists.',
      errors: { [field]: field === 'email' ? 'This email is already registered.' : 'This USN is already registered.' },
    });
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const student = await Student.create({
    name: name.trim(),
    usn: normUsn,
    email: normEmail,
    department: department.trim(),
    semester: sem,
    passwordHash,
  });

  issueToken(res, student);
  res.status(201).json({ student: publicStudent(student) });
}

export async function login(req, res) {
  const { email, password } = req.body || {};
  if (!email || !password) return res.status(400).json({ message: 'Enter your email and password.' });

  const student = await Student.findOne({ email: String(email).trim().toLowerCase() }).select('+passwordHash');
  // Same message for unknown email and wrong password to avoid account enumeration.
  const ok = student && (await bcrypt.compare(String(password), student.passwordHash));
  if (!ok) return res.status(401).json({ message: 'Incorrect email or password.' });

  issueToken(res, student);
  res.json({ student: publicStudent(student) });
}

export function logout(_req, res) {
  res.clearCookie(COOKIE_NAME, { ...cookieOptions(), maxAge: undefined });
  res.json({ message: 'Signed out.' });
}

export function me(req, res) {
  res.json({ student: publicStudent(req.student) });
}
