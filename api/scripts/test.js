// One command for tests: prepares a separate test database, builds, then runs them
const { execSync } = require('node:child_process');
const { rmSync } = require('node:fs');

try {
  process.loadEnvFile('../.env');
} catch {
  // No .env file: the settings come from the environment
}

let testUrl = process.env.TEST_DATABASE_URL;
if (!testUrl) {
  // Never the development database: add "_test" to its name
  const url = new URL(process.env.DATABASE_URL || 'postgresql://app:app@localhost:5432/app');
  url.pathname += '_test';
  testUrl = url.toString();
}

const env = {
  ...process.env,
  DATABASE_URL: testUrl,
  TEST_DATABASE_URL: testUrl,
  NODE_ENV: 'development',
  APP_ORIGIN: 'http://localhost:5173',
  // Tests never send real email
  SMTP_URL: '',
};
const run = (command) => execSync(command, { stdio: 'inherit', env });
try {
  run('npx prisma generate');
  run('npx prisma migrate deploy');
  // Without files of an earlier build
  rmSync('dist', { recursive: true, force: true });
  run('npx tsc');
  // One file at a time: they share the database
  run('node --test --test-concurrency=1 "test/*.test.js"');
} catch {
  process.exit(1);
}
