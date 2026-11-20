import mongoose from 'mongoose';
import Project from '../models/Project.js';
import { cleanProject } from '../utils/projectValidation.js';

const serialize = (p) => ({
  id: p._id,
  title: p.title,
  description: p.description,
  problemStatement: p.problemStatement,
  domain: p.domain,
  preferredTechnologies: p.preferredTechnologies,
  expectedOutcomes: p.expectedOutcomes,
  projectType: p.projectType,
  status: p.status,
  analysisStatus: p.analysisStatus,
  submittedAt: p.submittedAt,
  createdAt: p.createdAt,
  updatedAt: p.updatedAt,
});

const notFound = (res) => res.status(404).json({ message: 'Project not found.' });

// Ownership is enforced in the query itself: studentId always comes from the verified token.
// A project that belongs to someone else is indistinguishable from one that doesn't exist.
async function findOwned(req) {
  if (!mongoose.isValidObjectId(req.params.id)) return null;
  return Project.findOne({ _id: req.params.id, studentId: req.student._id });
}

export async function listProjects(req, res) {
  const projects = await Project.find({ studentId: req.student._id }).sort({ updatedAt: -1 });
  const submitted = projects.filter((p) => p.status === 'submitted').length;
  res.json({
    projects: projects.map(serialize),
    counts: { total: projects.length, drafts: projects.length - submitted, submitted },
  });
}

export async function getProject(req, res) {
  const project = await findOwned(req);
  if (!project) return notFound(res);
  res.json({ project: serialize(project) });
}

export async function createProject(req, res) {
  const submit = req.body?.submit === true;
  const result = cleanProject(req.body, { submit });
  if (result.errors) return res.status(400).json({ message: 'Please fix the highlighted fields.', errors: result.errors });

  const project = await Project.create({
    ...result.value,
    studentId: req.student._id,
    status: submit ? 'submitted' : 'draft',
    submittedAt: submit ? new Date() : null,
  });
  res.status(201).json({ project: serialize(project) });
}

export async function updateProject(req, res) {
  const project = await findOwned(req);
  if (!project) return notFound(res);
  if (project.status !== 'draft') return res.status(409).json({ message: 'Submitted projects can no longer be edited.' });

  const submit = req.body?.submit === true;
  const result = cleanProject(req.body, { submit });
  if (result.errors) return res.status(400).json({ message: 'Please fix the highlighted fields.', errors: result.errors });

  Object.assign(project, result.value);
  if (submit) { project.status = 'submitted'; project.submittedAt = new Date(); }
  await project.save();
  res.json({ project: serialize(project) });
}

export async function deleteProject(req, res) {
  const project = await findOwned(req);
  if (!project) return notFound(res);
  if (project.status !== 'draft') return res.status(409).json({ message: 'Only drafts can be deleted.' });
  await project.deleteOne();
  res.json({ message: 'Draft deleted.' });
}
