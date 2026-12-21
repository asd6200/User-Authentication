const configuredApiBase = import.meta.env.VITE_API_BASE_URL?.trim();
const productionApiBase = 'https://user-authentication-mezp.onrender.com/api';
const API_BASE = (
  import.meta.env.PROD
    ? configuredApiBase?.startsWith('http')
      ? configuredApiBase
      : productionApiBase
    : configuredApiBase || '/api'
).replace(/\/+$/, '');

let unauthorizedHandler = null;

export function setUnauthorizedHandler(handler) {
  unauthorizedHandler = handler;
}

export async function apiRequest(path, { method = 'GET', body, token, skipUnauthorizedHandler = false } = {}) {
  const headers = {
    'Content-Type': 'application/json',
  };

  const authToken = token ?? localStorage.getItem('auth_token');
  if (authToken) {
    headers.Authorization = `Bearer ${authToken}`;
  }

  const response = await fetch(`${API_BASE}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    if (response.status === 401 && !skipUnauthorizedHandler && unauthorizedHandler) {
      unauthorizedHandler(data);
    }
    const err = new Error(data.message || `Request failed (${response.status})`);
    err.status = response.status;
    err.code = data.code;
    err.data = data;
    throw err;
  }

  return data;
}
