// Replaces the local Docker database with a backup file
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');

const file = process.argv.slice(2).find((arg) => arg !== '--yes');
if (!file || !fs.existsSync(file) || !process.argv.includes('--yes')) {
  console.error('This OVERWRITES your database. Usage: npm run db:restore -- backups/<file>.dump --yes');
  process.exit(1);
}
// One transaction: if anything fails, the database stays as it was
const result = spawnSync(
  'docker',
  [
    'compose',
    'exec',
    '-T',
    'db',
    'pg_restore',
    '-U',
    'app',
    '-d',
    'app',
    '--clean',
    '--if-exists',
    '--single-transaction',
  ],
  { stdio: [fs.openSync(file, 'r'), 'inherit', 'inherit'] },
);
if (result.status !== 0) {
  console.error('Restore failed. Nothing was changed.');
  process.exit(1);
}
console.log('Restored');
