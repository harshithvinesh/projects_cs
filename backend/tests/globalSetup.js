// Runs once before all tests: applies any pending migrations to the test database, so tests run
// against exactly the schema production gets. Non-destructive: each test empties the tables itself
// (helpers.resetDb).
import { execSync } from 'node:child_process';

export default function setup() {
  const url = process.env.TEST_DATABASE_URL || 'postgresql://kym:kym-local-dev@127.0.0.1:5433/expense_tracker_test';
  if (!/test/i.test(url)) {
    throw new Error(`Refusing to run tests against a database without "test" in its URL: ${url}`);
  }
  try {
    execSync('npx prisma migrate deploy', {
      env: { ...process.env, DATABASE_URL: url, DIRECT_URL: url },
      stdio: 'pipe',
    });
  } catch (err) {
    throw new Error(
      `Could not prepare the test database (is it running? try: npm run db:test)\n${err.stderr || err.message}`,
      { cause: err },
    );
  }
}
