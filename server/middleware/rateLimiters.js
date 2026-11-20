import rateLimit from 'express-rate-limit';

export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many attempts. Please try again in a few minutes.' },
});

// Per-student limit on starting AI runs (keyed by authenticated identity, so apply after requireAuth).
export const aiRunLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 15,
  keyGenerator: (req) => req.student._id.toString(),
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'You’ve reached the hourly limit for AI analyses. Try again later.', code: 'APP_RATE_LIMITED' },
});
