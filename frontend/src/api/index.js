// One function per backend endpoint (docs/API.md). Each returns the response body ({ data, meta? }).
import { get, post, patch, del } from './client';

export const authApi = {
  me: () => get('/auth/me'),
  login: (body) => post('/auth/login', body),
  register: (body) => post('/auth/register', body),
  logout: () => post('/auth/logout'),
};

export const dashboardApi = {
  summary: (params) => get('/dashboard/summary', params),
  trend: (months = 12) => get('/dashboard/trend', { months }),
  latestPurchase: () => get('/dashboard/latest-purchase'),
  recentPurchases: (limit = 8) => get('/dashboard/recent-purchases', { limit }),
};

export const transactionsApi = {
  list: (params) => get('/transactions', params),
  create: (body) => post('/transactions', body),
  update: (id, body) => patch(`/transactions/${id}`, body),
  remove: (id) => del(`/transactions/${id}`),
};

export const categoriesApi = {
  list: () => get('/categories'),
};

export const clientsApi = {
  list: () => get('/clients'),
  create: (body) => post('/clients', body),
};

export const consultationsApi = {
  list: (params) => get('/consultations', params),
  create: (body) => post('/consultations', body),
  update: (id, body) => patch(`/consultations/${id}`, body),
};

// Query keys in one place so mutations know what to refresh.
export const keys = {
  me: ['me'],
  dashboard: ['dashboard'],
  categories: ['categories'],
  clients: ['clients'],
  consultations: ['consultations'],
  transactions: ['transactions'],
};
