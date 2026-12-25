// Saves the local Docker database to backups/<time>.dump
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');

fs.mkdirSync('backups', { recursive: true });
const file = `backups/${new Date().toISOString().replace(/[:.]/g, '-')}.dump`;
const out = fs.openSync(file, 'w');
const result = spawnSync('docker', ['compose', 'exec', '-T', 'db', 'pg_dump', '-U', 'app', '-Fc', 'app'], {
  stdio: ['ignore', out, 'inherit'],
});
fs.closeSync(out);
if (result.status !== 0 || !fs.statSync(file).size) {
  fs.rmSync(file);
  console.error('Backup failed. Is the database running? (npm run db:up)');
  process.exit(1);
}
console.log(`Saved ${file}`);
