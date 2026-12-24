// One function per backend endpoint (docs/API.md). Each returns the response body ({ data, meta? }).
import { get, post, put, patch, del, delWithBody, downloadCsv } from './client';

export const authApi = {
  me: () => get('/auth/me'),
  demo: () => post('/auth/demo', {}),
  logout: () => post('/auth/logout'),
  updateProfile: (body) => patch('/auth/profile', body),
  updatePreferences: (body) => patch('/auth/preferences', body),
};

export const dashboardApi = {
  summary: (params) => get('/dashboard/summary', params),
  trend: (months = 12) => get('/dashboard/trend', { months }),
  latestPurchase: () => get('/dashboard/latest-purchase'),
  recentPurchases: (limit = 8) => get('/dashboard/recent-purchases', { limit }),
  categories: (params) => get('/dashboard/categories', params),
  work: (params) => get('/dashboard/work', params),
  tds: (params) => get('/dashboard/tds', params),
  year: (fy) => get('/dashboard/year', fy ? { fy } : {}),
  target: (params) => get('/dashboard/target', params),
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

export const invoicesApi = {
  list: (params) => get('/invoices', params),
  create: (body) => post('/invoices', body),
  markPaid: (id) => post(`/invoices/${id}/paid`),
  undoPaid: (id) => del(`/invoices/${id}/paid`),
  cancel: (id) => post(`/invoices/${id}/cancel`),
};

export const billsApi = {
  list: () => get('/bills'),
  create: (body) => post('/bills', body),
  update: (id, body) => patch(`/bills/${id}`, body),
  remove: (id) => del(`/bills/${id}`),
  pay: (id) => post(`/bills/${id}/pay`),
  unpay: (id) => post(`/bills/${id}/unpay`),
};

export const loansApi = {
  list: () => get('/loans'),
  create: (body) => post('/loans', body),
  remove: (id) => del(`/loans/${id}`),
};

export const tradesApi = {
  book: () => get('/trades'),
  create: (body) => post('/trades', body),
  setPrice: (id, pricePaise) => patch(`/trades/holdings/${id}`, { pricePaise }),
  remove: (id) => del(`/trades/${id}`),
};

export const tasksApi = {
  list: (params) => get('/tasks', params),
  create: (body) => post('/tasks', body),
  update: (id, body) => patch(`/tasks/${id}`, body),
  remove: (id) => del(`/tasks/${id}`),
};

export const accountApi = {
  exportCsv: (dataset) => downloadCsv(`/account/export/${dataset}`, `kym-${dataset}.csv`),
  remove: (body) => delWithBody('/account', body),
};

// Query keys in one place so mutations know what to refresh.
export const targetsApi = {
  list: (params) => get('/income-targets', params),
  save: (month, body) => put(`/income-targets/${month}`, body),
  clear: (month) => del(`/income-targets/${month}`),
};

export const plannedBuysApi = {
  list: () => get('/planned-buys'),
  create: (body) => post('/planned-buys', body),
  update: (id, body) => patch(`/planned-buys/${id}`, body),
  remove: (id) => del(`/planned-buys/${id}`),
  setAside: (id, amountPaise) => put(`/planned-buys/${id}/set-aside`, { amountPaise }),
  undoSetAside: (id) => del(`/planned-buys/${id}/set-aside`),
  bought: (id, paidPaise) => post(`/planned-buys/${id}/bought`, { paidPaise }),
  undoBought: (id) => del(`/planned-buys/${id}/bought`),
};

export const keys = {
  me: ['me'],
  dashboard: ['dashboard'],
  categories: ['categories'],
  clients: ['clients'],
  consultations: ['consultations'],
  invoices: ['invoices'],
  transactions: ['transactions'],
  bills: ['bills'],
  loans: ['loans'],
  trades: ['trades'],
  tasks: ['tasks'],
  budgets: ['budgets'],
  targets: ['targets'],
  plannedBuys: ['planned-buys'],
  target: ['dashboard', 'target'], // under dashboard, so anything that refreshes the Overview refreshes it
};
