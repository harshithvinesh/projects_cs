// Runs before every test file. Points the app at a throwaway test database —
// never the real one. Start one with: npm run db:test
process.env.NODE_ENV = 'test';
process.env.DATABASE_URL =
  process.env.TEST_DATABASE_URL ||
  'mongodb://127.0.0.1:27018/expense_tracker_test?replicaSet=rs0&directConnection=true';
process.env.JWT_SECRET = 'test-only-secret-that-is-at-least-32-characters';
process.env.FRONTEND_URL = 'http://localhost:5173';
