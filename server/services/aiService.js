// Provider-agnostic LLM client (OpenAI chat-completions or Anthropic messages) using built-in fetch.
// No SDK dependency. Never logs prompts, responses or keys.

export class AiError extends Error {
  constructor(code, message, { status = null, retryable = false } = {}) {
    super(message);
    this.name = 'AiError';
    this.code = code;
    this.status = status;
    this.retryable = retryable;
  }
}

const PROVIDERS = {
  openai: { baseUrl: 'https://api.openai.com/v1', path: '/chat/completions' },
  anthropic: { baseUrl: 'https://api.anthropic.com/v1', path: '/messages' },
};

// Config is read at call time so a restart with a fixed .env is the only step needed.
export function getAiConfig(env = process.env) {
  const provider = (env.LLM_PROVIDER || '').toLowerCase();
  const missing = ['LLM_PROVIDER', 'LLM_API_KEY', 'LLM_MODEL'].filter((k) => !env[k]);
  const invalidProvider = provider && !PROVIDERS[provider];
  return {
    configured: missing.length === 0 && !invalidProvider,
    missing,
    invalidProvider: invalidProvider ? `LLM_PROVIDER must be one of: ${Object.keys(PROVIDERS).join(', ')}` : null,
    provider,
    apiKey: env.LLM_API_KEY,
    model: env.LLM_MODEL,
    baseUrl: (env.LLM_BASE_URL || PROVIDERS[provider]?.baseUrl || '').replace(/\/$/, ''),
    timeoutMs: Number(env.LLM_TIMEOUT_MS) || 60000,
    maxRetries: env.LLM_MAX_RETRIES !== undefined ? Number(env.LLM_MAX_RETRIES) : 2,
    retryBaseMs: env.LLM_RETRY_BASE_MS !== undefined ? Number(env.LLM_RETRY_BASE_MS) : 1000,
  };
}

export function configProblem(cfg = getAiConfig()) {
  if (cfg.configured) return null;
  if (cfg.invalidProvider) return cfg.invalidProvider;
  return `The AI service is not configured. Set ${cfg.missing.join(', ')} in the server .env file and restart the server.`;
}

function mapStatus(status) {
  if (status === 401 || status === 403) return new AiError('AI_AUTH_FAILED', 'The AI provider rejected the configured API key.', { status });
  if (status === 429) return new AiError('AI_RATE_LIMITED', 'The AI provider’s rate limit was reached. Try again in a few minutes.', { status, retryable: true });
  if (status === 408 || status >= 500) return new AiError('AI_PROVIDER_ERROR', `The AI provider is temporarily unavailable (status ${status}).`, { status, retryable: true });
  return new AiError('AI_PROVIDER_ERROR', `The AI provider rejected the request (status ${status}). Check LLM_MODEL and LLM_PROVIDER.`, { status });
}

async function callOnce(cfg, { system, user }) {
  const spec = PROVIDERS[cfg.provider];
  const headers = { 'Content-Type': 'application/json' };
  let body;
  if (cfg.provider === 'openai') {
    headers.Authorization = `Bearer ${cfg.apiKey}`;
    body = { model: cfg.model, messages: [{ role: 'system', content: system }, { role: 'user', content: user }], response_format: { type: 'json_object' } };
  } else {
    headers['x-api-key'] = cfg.apiKey;
    headers['anthropic-version'] = '2023-06-01';
    body = { model: cfg.model, max_tokens: 3000, system, messages: [{ role: 'user', content: user }] };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), cfg.timeoutMs);
  let res;
  try {
    res = await fetch(`${cfg.baseUrl}${spec.path}`, { method: 'POST', headers, body: JSON.stringify(body), signal: controller.signal });
  } catch (e) {
    if (e.name === 'AbortError') throw new AiError('AI_TIMEOUT', 'The AI provider took too long to respond.', { retryable: true });
    throw new AiError('AI_NETWORK', 'Could not reach the AI provider.', { retryable: true });
  } finally {
    clearTimeout(timer);
  }

  if (!res.ok) {
    const err = mapStatus(res.status);
    const ra = Number(res.headers.get('retry-after'));
    if (Number.isFinite(ra)) err.retryAfterMs = Math.min(ra * 1000, 30000);
    throw err;
  }

  const data = await res.json().catch(() => null);
  const text = cfg.provider === 'openai'
    ? data?.choices?.[0]?.message?.content
    : data?.content?.filter((b) => b.type === 'text').map((b) => b.text).join('');
  if (!text || typeof text !== 'string') throw new AiError('AI_BAD_OUTPUT', 'The AI provider returned an empty response.', { retryable: true });
  return text;
}

export function parseJsonLoose(text) {
  const stripped = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  try { return JSON.parse(stripped); } catch { /* fall through */ }
  const a = stripped.indexOf('{'), b = stripped.lastIndexOf('}');
  if (a !== -1 && b > a) { try { return JSON.parse(stripped.slice(a, b + 1)); } catch { /* fall through */ } }
  throw new AiError('AI_BAD_OUTPUT', 'The AI response was not valid JSON.', { retryable: true });
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Retries only transient failures (429, 5xx, timeouts, network, unparseable output).
export async function generateJson({ system, user }) {
  const cfg = getAiConfig();
  const problem = configProblem(cfg);
  if (problem) throw new AiError('AI_NOT_CONFIGURED', problem);

  let lastErr;
  for (let attempt = 0; attempt <= cfg.maxRetries; attempt++) {
    try {
      const text = await callOnce(cfg, { system, user });
      return { data: parseJsonLoose(text), model: cfg.model, provider: cfg.provider, attempts: attempt + 1 };
    } catch (err) {
      lastErr = err;
      if (!(err instanceof AiError) || !err.retryable || attempt === cfg.maxRetries) throw err;
      await sleep(err.retryAfterMs ?? cfg.retryBaseMs * 2 ** attempt);
    }
  }
  throw lastErr;
}
