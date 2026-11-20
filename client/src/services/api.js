// Thin fetch wrapper. Auth is an httpOnly cookie, so no token is ever readable by JS.
export class ApiError extends Error {
  constructor(message, status, fieldErrors = {}) {
    super(message);
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

async function request(path, { method = 'GET', body } = {}) {
  let res;
  try {
    res = await fetch(`/api${path}`, {
      method,
      credentials: 'include',
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError('Cannot reach the server. Check that the API is running.', 0);
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(data.message || 'Request failed.', res.status, data.errors);
  return data;
}

export const authApi = {
  register: (payload) => request('/auth/register', { method: 'POST', body: payload }),
  login: (payload) => request('/auth/login', { method: 'POST', body: payload }),
  logout: () => request('/auth/logout', { method: 'POST' }),
  me: () => request('/auth/me'),
};

export const profileApi = {
  get: () => request('/profile'),
  updateAcademic: (payload) => request('/profile', { method: 'PUT', body: payload }),
  updateSkills: (payload) => request('/profile/skills', { method: 'PUT', body: payload }),
};

export const projectApi = {
  list: () => request('/projects'),
  get: (id) => request(`/projects/${id}`),
  create: (payload) => request('/projects', { method: 'POST', body: payload }),
  update: (id, payload) => request(`/projects/${id}`, { method: 'PUT', body: payload }),
  remove: (id) => request(`/projects/${id}`, { method: 'DELETE' }),
};

export const agentApi = {
  status: () => request('/agents/status'),
  run: (projectId) => request('/agents/project-intake/run', { method: 'POST', body: { projectId } }),
  list: ({ projectId, limit } = {}) => {
    const q = new URLSearchParams();
    if (projectId) q.set('projectId', projectId);
    if (limit) q.set('limit', limit);
    return request(`/agents/executions${q.toString() ? `?${q}` : ''}`);
  },
  get: (id) => request(`/agents/executions/${id}`),
};
