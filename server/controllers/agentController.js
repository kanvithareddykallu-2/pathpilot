import mongoose from 'mongoose';
import AgentExecution from '../models/AgentExecution.js';
import { getAiConfig, configProblem } from '../services/aiService.js';

import {
  startProjectIntake,
  startFeasibilityAnalysis,
  startScopeDefinition,
  reapStale,
} from '../orchestrator/agentOrchestrator.js';

import { HttpError } from '../utils/HttpError.js';

const summary = (e) => ({
  id: e._id,
  projectId: e.projectId,
  projectTitle: e.projectTitle,
  agentName: e.agentName,
  version: e.version,
  executionStatus: e.executionStatus,
  provider: e.provider,
  model: e.model,
  attempts: e.attempts,
  errorCode: e.errorCode,
  errorMessage: e.errorMessage,
  createdAt: e.createdAt,
  startedAt: e.startedAt,
  completedAt: e.completedAt,
});

export function aiStatus(_req, res) {
  const cfg = getAiConfig();

  res.json({
    configured: cfg.configured,
    message: configProblem(cfg),
    provider: cfg.configured ? cfg.provider : null,
    model: cfg.configured ? cfg.model : null,
  });
}

// Runs Project Intake.
export async function runProjectIntake(req, res) {
  const projectId =
    typeof req.body?.projectId === 'string'
      ? req.body.projectId
      : '';

  const execution = await startProjectIntake({
    student: req.student,
    projectId,
  });

  res.status(202).json({ execution: summary(execution) });
}

// Runs Feasibility Analysis.
export async function runFeasibilityAnalysis(req, res) {
  const projectId =
    typeof req.body?.projectId === 'string'
      ? req.body.projectId
      : '';

  const execution = await startFeasibilityAnalysis({
    student: req.student,
    projectId,
  });

  res.status(202).json({ execution: summary(execution) });
}

// Runs Scope Definition.
export async function runScopeDefinition(req, res) {
  const projectId =
    typeof req.body?.projectId === 'string'
      ? req.body.projectId
      : '';

  const execution = await startScopeDefinition({
    student: req.student,
    projectId,
  });

  res.status(202).json({ execution: summary(execution) });
}

// Lists previous executions.
export async function listExecutions(req, res) {
  await reapStale(req.student._id);

  const filter = { studentId: req.student._id };

  if (req.query.projectId) {
    if (!mongoose.isValidObjectId(req.query.projectId)) {
      return res.json({ executions: [] });
    }

    filter.projectId = req.query.projectId;
  }

  const limit = Math.min(
    Math.max(parseInt(req.query.limit, 10) || 20, 1),
    50
  );

  const rows = await AgentExecution.find(filter)
    .select('-inputSnapshot -output')
    .sort({ createdAt: -1 })
    .limit(limit);

  res.json({ executions: rows.map(summary) });
}

// Gets one execution and its output.
export async function getExecution(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    throw new HttpError(404, 'Analysis not found.', 'NOT_FOUND');
  }

  await reapStale(req.student._id);

  const ex = await AgentExecution.findOne({
    _id: req.params.id,
    studentId: req.student._id,
  }).select('-inputSnapshot');

  if (!ex) {
    throw new HttpError(404, 'Analysis not found.', 'NOT_FOUND');
  }

  res.json({
    execution: {
      ...summary(ex),
      output: ex.output,
    },
  });
}
