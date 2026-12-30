// Runs the whole project on this computer with one command: npm run up
// Safe to run again: it only does the steps that are missing, and never deletes data
const { spawnSync } = require('node:child_process');
const { randomBytes } = require('node:crypto');
const fs = require('node:fs');
const net = require('node:net');
const path = require('node:path');

process.chdir(path.join(__dirname, '..'));

function stop(message) {
  console.error(message);
  process.exit(1);
}

// Without a shell. npm itself is a script, so Node runs it: npm says where it is in npm_execpath
const npm = process.env.npm_execpath;
if (!npm) stop('Start this with: npm run up');
const docker = (...words) => spawnSync('docker', words, { stdio: 'ignore' }).status === 0;
const runNpm = (...words) => spawnSync(process.execPath, [npm, ...words], { stdio: 'inherit' }).status === 0;
function step(...words) {
  console.log(`> npm ${words.join(' ')}`);
  if (!runNpm(...words)) stop(`This step failed: npm ${words.join(' ')}`);
}

const answers = (port, host) =>
  new Promise((resolve) => {
    const socket = net.connect({ port, host, timeout: 1000 });
    const done = (result) => () => {
      socket.destroy();
      resolve(result);
    };
    socket.once('connect', done(true)).once('error', done(false)).once('timeout', done(false));
  });

async function main() {
  for (const port of [3000, 5173])
    if ((await answers(port, '127.0.0.1')) || (await answers(port, '::1')))
      stop(`Port ${port} is in use. The project may already be running: open http://localhost:5173, or stop it first`);
  if (!docker('info')) stop('Docker is not running. Open Docker Desktop, wait until it is ready, and try again');

  if (!fs.existsSync('.env')) {
    const text = fs
      .readFileSync('.env.example', 'utf8')
      .replace(/^JWT_SECRET=.*/m, `JWT_SECRET=${randomBytes(32).toString('hex')}`)
      .replace(/^ADMIN_PASSWORD=.*/m, `ADMIN_PASSWORD=${randomBytes(12).toString('base64url')}`);
    fs.writeFileSync('.env', text);
    console.log('Made .env with new secrets. The first admin is in it: ADMIN_EMAIL and ADMIN_PASSWORD');
  }
  if (!fs.existsSync('node_modules')) step('ci');
  step('run', 'db:up');
  const end = Date.now() + 60_000;
  while (!docker('compose', 'exec', '-T', 'db', 'pg_isready', '-h', '127.0.0.1', '-U', 'app')) {
    if (Date.now() > end) stop('The database did not start. See: docker compose logs db');
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  step('run', 'db:setup');
  console.log('\nOpen http://localhost:5173 (Ctrl+C stops the website; the database keeps running)\n');
  // Ctrl+C reaches the website too. Wait for it to finish instead of leaving first
  process.on('SIGINT', () => {});
  runNpm('run', 'dev');
}

main().catch((error) => stop(error.message));
