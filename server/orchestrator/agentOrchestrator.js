import mongoose from 'mongoose';
import Project from '../models/Project.js';
import AgentExecution from '../models/AgentExecution.js';
import { AiError, getAiConfig, configProblem } from '../services/aiService.js';
import * as projectIntakeAgent from '../agents/projectIntakeAgent.js';
import { HttpError } from '../utils/HttpError.js';

const STALE_MS = 5 * 60 * 1000;
const ACTIVE = ['pending', 'processing'];

const safeError = (err) =>
  err instanceof AiError
    ? { code: err.code, message: err.message }
    : { code: 'INTERNAL', message: 'The analysis failed unexpectedly. Please try again.' };

// A server restart mid-run would otherwise leave an execution "processing" forever.
export async function reapStale(studentId) {
  const stale = await AgentExecution.find({ studentId, executionStatus: { $in: ACTIVE }, createdAt: { $lt: new Date(Date.now() - STALE_MS) } });
  for (const ex of stale) {
    ex.executionStatus = 'failed';
    ex.errorCode = 'AI_INTERRUPTED';
    ex.errorMessage = 'The analysis was interrupted before it finished. Run it again.';
    ex.completedAt = new Date();
    await ex.save();
    await Project.updateOne({ _id: ex.projectId, studentId }, { analysisStatus: 'failed' });
  }
}

// Validates, records a "pending" execution from real MongoDB data, then runs the agent in the background.
export async function startProjectIntake({ student, projectId }) {
  if (!mongoose.isValidObjectId(projectId)) throw new HttpError(404, 'Project not found.', 'NOT_FOUND');
  const project = await Project.findOne({ _id: projectId, studentId: student._id });
  if (!project) throw new HttpError(404, 'Project not found.', 'NOT_FOUND');
  if (project.status !== 'submitted') throw new HttpError(409, 'Submit the project before running an analysis.', 'NOT_SUBMITTED');

  const cfg = getAiConfig();
  const problem = configProblem(cfg);
  if (problem) throw new HttpError(503, problem, 'AI_NOT_CONFIGURED');

  await reapStale(student._id);
  const active = await AgentExecution.findOne({ projectId: project._id, executionStatus: { $in: ACTIVE } });
  if (active) throw new HttpError(409, 'An analysis is already running for this project.', 'ALREADY_RUNNING');

  const version = (await AgentExecution.countDocuments({ projectId: project._id })) + 1;
  const execution = await AgentExecution.create({
    studentId: student._id,
    projectId: project._id,
    projectTitle: project.title,
    agentName: projectIntakeAgent.AGENT_NAME,
    version,
    executionStatus: 'pending',
    inputSnapshot: projectIntakeAgent.buildContext(student, project),
    provider: cfg.provider,
    model: cfg.model,
  });
  await Project.updateOne({ _id: project._id }, { analysisStatus: 'pending' });

  setImmediate(() => execute(execution._id).catch((e) => console.error('Execution bookkeeping failed:', execution._id.toString(), e.message)));
  return execution;
}

async function execute(executionId) {
  const ex = await AgentExecution.findById(executionId);
  if (!ex) return;
  ex.executionStatus = 'processing';
  ex.startedAt = new Date();
  await ex.save();
  await Project.updateOne({ _id: ex.projectId }, { analysisStatus: 'processing' });

  try {
    const result = await projectIntakeAgent.run(ex.inputSnapshot);
    ex.output = result.output;
    ex.model = result.model;
    ex.provider = result.provider;
    ex.attempts = result.attempts;
    ex.executionStatus = 'completed';
  } catch (err) {
    const { code, message } = safeError(err);
    ex.executionStatus = 'failed';
    ex.errorCode = code;
    ex.errorMessage = message;
    console.error(`Agent execution ${ex._id} failed: ${code}${err.status ? ` (provider status ${err.status})` : ''}`);
  }
  ex.completedAt = new Date();
  await ex.save();
  await Project.updateOne({ _id: ex.projectId }, { analysisStatus: ex.executionStatus });
}
