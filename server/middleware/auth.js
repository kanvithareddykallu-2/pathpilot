import jwt from 'jsonwebtoken';
import Student from '../models/Student.js';

export const COOKIE_NAME = 'pp_token';

// Identity always comes from the verified token, never from request body/params.
export async function requireAuth(req, res, next) {
  try {
    const token = req.cookies?.[COOKIE_NAME];
    if (!token) return res.status(401).json({ message: 'Please sign in to continue.' });
    const { id } = jwt.verify(token, process.env.JWT_SECRET);
    const student = await Student.findById(id);
    if (!student) return res.status(401).json({ message: 'Account no longer exists.' });
    req.student = student;
    next();
  } catch {
    res.status(401).json({ message: 'Your session has expired. Please sign in again.' });
  }
}
