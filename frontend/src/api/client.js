import axios from 'axios';

// Same-origin /api (Vite proxy in dev, Vercel rewrite in production).
// Clerk attaches Authorization: Bearer <short-lived JWT> on each request via setAuthTokenGetter;
// the demo account uses an httpOnly cookie. No tokens are ever stored in localStorage.
export const api = axios.create({
  baseURL: '/api',
  withCredentials: true,
  timeout: 20000,
});

let tokenGetter = null;

export function setAuthTokenGetter(fn) {
  tokenGetter = fn;
}

api.interceptors.request.use(async (config) => {
  if (tokenGetter) {
    const token = await tokenGetter().catch(() => null);
    if (token) {
      config.headers = config.headers || {};
      config.headers.Authorization = `Bearer ${token}`;
    }
  }
  return config;
});

// Unwrap { data } so callers get the payload directly.
export async function get(url, params) {
  return (await api.get(url, { params })).data;
}
export async function post(url, body) {
  return (await api.post(url, body)).data;
}
export async function put(url, body) {
  return (await api.put(url, body)).data;
}
export async function patch(url, body) {
  return (await api.patch(url, body)).data;
}
export async function del(url, params) {
  return (await api.delete(url, { params })).data;
}
// DELETE with a JSON body (e.g. confirming an account deletion).
export async function delWithBody(url, body) {
  return (await api.delete(url, { data: body })).data;
}

// Authenticated CSV download via blob so Clerk Authorization headers work reliably.
export async function downloadCsv(url, fallbackFilename) {
  const response = await api.get(url, { responseType: 'blob' });
  const disposition = response.headers?.['content-disposition'] || '';
  const match = /filename="([^"]+)"/.exec(disposition);
  const filename = match?.[1] || fallbackFilename;
  const blobUrl = URL.createObjectURL(response.data);
  try {
    const link = document.createElement('a');
    link.href = blobUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
  } finally {
    URL.revokeObjectURL(blobUrl);
  }
}

// A message that is safe and useful to show the user.
export function errorMessage(error, fallback = 'Something went wrong. Please try again.') {
  if (!error) return '';
  if (error.code === 'ECONNABORTED') return 'The server took too long to answer. Please try again.';
  if (!error.response) return 'Can’t reach the server. Check your connection.';
  return error.response.data?.error?.message || fallback;
}

// Field-level messages from a VALIDATION_ERROR, e.g. { amountPaise: 'Must be positive' }.
export function fieldErrors(error) {
  const details = error?.response?.data?.error?.details || [];
  return Object.fromEntries(details.map((d) => [d.field.replace(/^body\./, ''), d.message]));
}

export const isUnauthorized = (error) => error?.response?.status === 401;
