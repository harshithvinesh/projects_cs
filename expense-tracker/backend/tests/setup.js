// Runs before every test file. Points the app at a throwaway test database —
// never the real one. Start one with: npm run db:test
process.env.NODE_ENV = 'test';
process.env.DATABASE_URL =
  process.env.TEST_DATABASE_URL || 'postgresql://kym:kym-local-dev@127.0.0.1:5433/expense_tracker_test';
process.env.DIRECT_URL = process.env.DATABASE_URL; // no pooler in tests
process.env.JWT_SECRET = 'test-only-secret-that-is-at-least-32-characters';
process.env.FRONTEND_URL = 'http://localhost:5173';
process.env.GOOGLE_CLIENT_ID = 'test-client-id.apps.googleusercontent.com';
