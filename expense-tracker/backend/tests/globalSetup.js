// Runs once before all tests: syncs indexes (unique email, fingerprints…) to the test DB.
import { execSync } from 'node:child_process';

export default function setup() {
  const url =
    process.env.TEST_DATABASE_URL ||
    'mongodb://127.0.0.1:27018/expense_tracker_test?replicaSet=rs0&directConnection=true';
  if (!/test/i.test(url)) {
    throw new Error(`Refusing to run tests against a database without "test" in its URL: ${url}`);
  }
  try {
    execSync('npx prisma db push --skip-generate', {
      env: { ...process.env, DATABASE_URL: url },
      stdio: 'pipe',
    });
  } catch (err) {
    throw new Error(
      `Could not prepare the test database (is it running? try: npm run db:test)\n${err.stderr || err.message}`,
    );
  }
}
