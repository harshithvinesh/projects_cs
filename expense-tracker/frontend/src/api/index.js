// One function per backend endpoint (docs/API.md). Each returns the response body ({ data, meta? }).
import { get, post, put, patch, del, delWithBody } from './client';

export const authApi = {
  me: () => get('/auth/me'),
  login: (body) => post('/auth/login', body),
  register: (body) => post('/auth/register', body),
  logout: () => post('/auth/logout'),
  google: (credential) => post('/auth/google', { credential }),
  updateProfile: (body) => patch('/auth/profile', body),
  updatePreferences: (body) => patch('/auth/preferences', body),
  changePassword: (body) => post('/auth/password', body),
};

export const dashboardApi = {
  summary: (params) => get('/dashboard/summary', params),
  trend: (months = 12) => get('/dashboard/trend', { months }),
  latestPurchase: () => get('/dashboard/latest-purchase'),
  recentPurchases: (limit = 8) => get('/dashboard/recent-purchases', { limit }),
  categories: (params) => get('/dashboard/categories', params),
  tds: (params) => get('/dashboard/tds', params),
  year: (fy) => get('/dashboard/year', fy ? { fy } : {}),
  layout: () => get('/dashboard/layout'),
  saveLayout: (layout) => put('/dashboard/layout', layout),
  resetLayout: () => del('/dashboard/layout'),
};

export const budgetsApi = {
  list: (params) => get('/budgets', params),
  save: (month, body) => put(`/budgets/${month}`, body),
  clear: (month) => del(`/budgets/${month}`),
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
  update: (id, body) => patch(`/clients/${id}`, body),
};

export const consultationsApi = {
  list: (params) => get('/consultations', params),
  create: (body) => post('/consultations', body),
  update: (id, body) => patch(`/consultations/${id}`, body),
};

export const billsApi = {
  list: () => get('/bills'),
  create: (body) => post('/bills', body),
  update: (id, body) => patch(`/bills/${id}`, body),
  remove: (id) => del(`/bills/${id}`),
  pay: (id) => post(`/bills/${id}/pay`),
  unpay: (id) => post(`/bills/${id}/unpay`),
};

export const tasksApi = {
  list: (params) => get('/tasks', params),
  create: (body) => post('/tasks', body),
  update: (id, body) => patch(`/tasks/${id}`, body),
  remove: (id) => del(`/tasks/${id}`),
};

export const accountApi = {
  // A plain link downloads it: the cookie goes along and the API answers with a CSV attachment.
  exportUrl: (dataset) => `/api/account/export/${dataset}`,
  remove: (body) => delWithBody('/account', body),
};

// Query keys in one place so mutations know what to refresh.
export const keys = {
  me: ['me'],
  dashboard: ['dashboard'],
  categories: ['categories'],
  clients: ['clients'],
  consultations: ['consultations'],
  transactions: ['transactions'],
  bills: ['bills'],
  tasks: ['tasks'],
  budgets: ['budgets'],
};
