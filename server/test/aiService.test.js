import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { generateJson, getAiConfig, configProblem } from '../services/aiService.js';

// A local HTTP server stands in for the provider so request building, parsing,
// retry and error mapping can be verified without a real key. Test-only.
function mock(handler) {
  return new Promise((resolve) => {
    const calls = [];
    const server = http.createServer((req, res) => {
      let body = '';
      req.on('data', (c) => (body += c));
      req.on('end', () => { calls.push({ url: req.url, headers: req.headers, body: body ? JSON.parse(body) : null }); handler(calls.length, req, res); });
    });
    server.listen(0, '127.0.0.1', () => resolve({ url: `http://127.0.0.1:${server.address().port}`, calls, close: () => { server.closeAllConnections(); server.close(); } }));
  });
}
const KEYS = ['LLM_PROVIDER', 'LLM_API_KEY', 'LLM_MODEL', 'LLM_BASE_URL', 'LLM_TIMEOUT_MS', 'LLM_MAX_RETRIES', 'LLM_RETRY_BASE_MS'];
const setEnv = (env) => { KEYS.forEach((k) => delete process.env[k]); Object.assign(process.env, { LLM_RETRY_BASE_MS: '1', ...env }); };
const json = (res, status, obj, headers = {}) => { res.writeHead(status, { 'Content-Type': 'application/json', ...headers }); res.end(JSON.stringify(obj)); };
const prompt = { system: 'sys', user: 'usr' };

test('reports exactly which settings are missing', () => {
  setEnv({ LLM_PROVIDER: 'openai' });
  const cfg = getAiConfig();
  assert.equal(cfg.configured, false);
  assert.deepEqual(cfg.missing, ['LLM_API_KEY', 'LLM_MODEL']);
  assert.match(configProblem(cfg), /LLM_API_KEY, LLM_MODEL/);
});

test('no key -> AI_NOT_CONFIGURED, no network call, no fallback', async () => {
  setEnv({});
  await assert.rejects(generateJson(prompt), (e) => e.code === 'AI_NOT_CONFIGURED');
});

test('openai: sends bearer key + model + messages, parses JSON', async () => {
  const m = await mock((_n, _q, res) => json(res, 200, { choices: [{ message: { content: '{"ok":true}' } }] }));
  setEnv({ LLM_PROVIDER: 'openai', LLM_API_KEY: 'sk-test', LLM_MODEL: 'm1', LLM_BASE_URL: m.url });
  const r = await generateJson(prompt);
  assert.deepEqual(r.data, { ok: true });
  assert.equal(m.calls[0].url, '/chat/completions');
  assert.equal(m.calls[0].headers.authorization, 'Bearer sk-test');
  assert.equal(m.calls[0].body.model, 'm1');
  assert.deepEqual(m.calls[0].body.messages.map((x) => x.role), ['system', 'user']);
  m.close();
});

test('anthropic: sends x-api-key, system prompt, parses fenced JSON', async () => {
  const m = await mock((_n, _q, res) => json(res, 200, { content: [{ type: 'text', text: '```json\n{"ok":2}\n```' }] }));
  setEnv({ LLM_PROVIDER: 'anthropic', LLM_API_KEY: 'ak-test', LLM_MODEL: 'm2', LLM_BASE_URL: m.url });
  const r = await generateJson(prompt);
  assert.deepEqual(r.data, { ok: 2 });
  assert.equal(m.calls[0].url, '/messages');
  assert.equal(m.calls[0].headers['x-api-key'], 'ak-test');
  assert.equal(m.calls[0].body.system, 'sys');
  m.close();
});

test('429 is retried and then succeeds', async () => {
  const m = await mock((n, _q, res) => (n === 1 ? json(res, 429, {}, { 'retry-after': '0' }) : json(res, 200, { choices: [{ message: { content: '{"a":1}' } }] })));
  setEnv({ LLM_PROVIDER: 'openai', LLM_API_KEY: 'k', LLM_MODEL: 'm', LLM_BASE_URL: m.url });
  const r = await generateJson(prompt);
  assert.equal(r.attempts, 2); assert.equal(m.calls.length, 2);
  m.close();
});

test('persistent 429 ends as AI_RATE_LIMITED after bounded retries', async () => {
  const m = await mock((_n, _q, res) => json(res, 429, {}, { 'retry-after': '0' }));
  setEnv({ LLM_PROVIDER: 'openai', LLM_API_KEY: 'k', LLM_MODEL: 'm', LLM_BASE_URL: m.url, LLM_MAX_RETRIES: '2' });
  await assert.rejects(generateJson(prompt), (e) => e.code === 'AI_RATE_LIMITED');
  assert.equal(m.calls.length, 3);
  m.close();
});

test('401 is not retried and maps to AI_AUTH_FAILED', async () => {
  const m = await mock((_n, _q, res) => json(res, 401, { error: 'secret details' }));
  setEnv({ LLM_PROVIDER: 'openai', LLM_API_KEY: 'k', LLM_MODEL: 'm', LLM_BASE_URL: m.url });
  await assert.rejects(generateJson(prompt), (e) => e.code === 'AI_AUTH_FAILED' && !e.message.includes('secret'));
  assert.equal(m.calls.length, 1);
  m.close();
});

test('400 (e.g. bad model) is not retried', async () => {
  const m = await mock((_n, _q, res) => json(res, 400, {}));
  setEnv({ LLM_PROVIDER: 'openai', LLM_API_KEY: 'k', LLM_MODEL: 'm', LLM_BASE_URL: m.url });
  await assert.rejects(generateJson(prompt), (e) => e.code === 'AI_PROVIDER_ERROR' && e.status === 400);
  assert.equal(m.calls.length, 1);
  m.close();
});

test('non-JSON output -> AI_BAD_OUTPUT', async () => {
  const m = await mock((_n, _q, res) => json(res, 200, { choices: [{ message: { content: 'Sure! Here you go.' } }] }));
  setEnv({ LLM_PROVIDER: 'openai', LLM_API_KEY: 'k', LLM_MODEL: 'm', LLM_BASE_URL: m.url, LLM_MAX_RETRIES: '0' });
  await assert.rejects(generateJson(prompt), (e) => e.code === 'AI_BAD_OUTPUT');
  m.close();
});

test('slow provider -> AI_TIMEOUT', async () => {
  const m = await mock(() => { /* never responds */ });
  setEnv({ LLM_PROVIDER: 'openai', LLM_API_KEY: 'k', LLM_MODEL: 'm', LLM_BASE_URL: m.url, LLM_TIMEOUT_MS: '60', LLM_MAX_RETRIES: '0' });
  await assert.rejects(generateJson(prompt), (e) => e.code === 'AI_TIMEOUT');
  m.close();
});
