import axios from 'axios';

// Same-origin /api (Vite proxy in dev, Vercel rewrite in production), so the httpOnly
// login cookie is sent automatically. No tokens are ever stored in JavaScript.
export const api = axios.create({
  baseURL: '/api',
  withCredentials: true,
  timeout: 20000,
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
