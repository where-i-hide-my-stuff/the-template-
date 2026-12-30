// Makes a new project from this template in another folder. This folder is not changed.
// npm run new-project -- ../my-shop "My Shop"              everything
// npm run new-project -- ../my-clinic "My Clinic" --no-shop    without items and orders
const { execFileSync } = require('node:child_process');
const { createHash, randomBytes } = require('node:crypto');
const fs = require('node:fs');
const net = require('node:net');
const path = require('node:path');

const root = path.join(__dirname, '..');
const words = process.argv.slice(2);
const noShop = words.includes('--no-shop');
const [folder, name, ...rest] = words.filter((word) => word !== '--no-shop');

function stop(message) {
  console.error(message);
  process.exit(1);
}

if (!folder || !name?.trim() || rest.length || folder.startsWith('-') || name.startsWith('-'))
  stop('Usage: npm run new-project -- <new folder> "<business name>" [--no-shop]');
// npm changes the current folder, INIT_CWD is where the command was typed
const target = path.resolve(process.env.INIT_CWD || process.cwd(), folder);
if (fs.existsSync(target)) stop(`${target} already exists. Choose a new folder`);
if (!path.relative(root, target).startsWith('..') && !path.isAbsolute(path.relative(root, target)))
  stop('Choose a folder outside the template');
// Used for the package and the database container, so two projects never share a database
const slug = path
  .basename(target)
  .toLowerCase()
  .replace(/[^a-z0-9]+/g, '-')
  .replace(/^-|-$/g, '');
if (!slug) stop('The folder name needs at least one letter (a-z) or number');

const inTarget = (file) => path.join(target, file);
function edit(file, change) {
  const before = fs.readFileSync(inTarget(file), 'utf8');
  const after = change(before);
  if (after === before) throw new Error(`Nothing to change in ${file}. The template changed: update this script`);
  fs.writeFileSync(inTarget(file), after);
}

const isFree = (port) =>
  new Promise((resolve) => {
    const server = net.createServer();
    server.once('error', () => resolve(false));
    server.listen(port, '127.0.0.1', () => server.close(() => resolve(true)));
  });

// Removes lines marked with the word, and everything between <word>:start and <word>:end
function without(word, text, file) {
  let inside = false;
  const kept = text.split('\n').filter((line) => {
    if (line.includes(`${word}:start`)) inside = true;
    const keep = !inside && !line.includes(word);
    if (line.includes(`${word}:end`)) inside = false;
    return keep;
  });
  if (inside) throw new Error(`${word}:end is missing in ${file}`);
  return (
    kept
      .join('\n')
      .replace(/\n{3,}/g, '\n\n')
      .trimEnd() + '\n'
  );
}

function removeMarked(word, files) {
  for (const file of files) {
    if (!fs.existsSync(inTarget(file))) continue;
    const text = fs.readFileSync(inTarget(file), 'utf8');
    if (text.includes(word)) fs.writeFileSync(inTarget(file), without(word, text, file));
  }
}

function removeShop() {
  for (const file of ['api/src/shop', 'api/test/shop.test.js', 'web/src/shop'])
    fs.rmSync(inTarget(file), { recursive: true });
  // The old migrations stay, because later ones build on them
  const folder = 'api/prisma/migrations/a04_no_shop';
  fs.mkdirSync(inTarget(folder));
  fs.writeFileSync(
    inTarget(`${folder}/migration.sql`),
    'DROP TABLE "OrderLine", "Order", "ItemImage", "Item";\nDROP TYPE "OrderStatus", "PaymentMethod";\n',
  );
}

async function main() {
  // Everything git knows or would add: no secrets, backups or installed packages
  const list = execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], { cwd: root });
  const files = [...new Set(list.toString().split('\0'))].filter(
    (file) => file && !file.endsWith('.log') && fs.existsSync(path.join(root, file)),
  );
  for (const file of files) {
    fs.mkdirSync(path.dirname(inTarget(file)), { recursive: true });
    fs.copyFileSync(path.join(root, file), inTarget(file));
  }
  // This command and its check belong to the template, not to the new project
  fs.rmSync(inTarget('scripts/new-project.js'));
  edit('package.json', (text) => text.replace(/,\n *"new-project": "[^"]*"/, ''));
  removeMarked('template-only', files);
  edit('.github/workflows/ci.yml', (text) =>
    text.replace(/ *# new-project is .*\n/, '').replace('docker, new-project, backup', 'docker, backup'),
  );
  if (noShop) {
    removeShop();
    removeMarked('shop-only', files);
  }

  // Depends on the name, so projects get different ports even when they are not running
  let port = 15_000 + (createHash('sha256').update(slug).digest().readUInt16BE() % 10_000);
  while (!(await isFree(port))) port++;
  const html = name.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const secret = () => randomBytes(32).toString('hex');
  const usePort = (text) => text.replace(/@localhost:\d+\//g, `@localhost:${port}/`);
  const quoted = /['\\\n]/.test(name) ? JSON.stringify(name) : `'${name}'`;
  // A function as replacement: "$" in a name has no special meaning then
  edit('web/src/brand.ts', (text) => text.replace(/name: '[^']*'/, () => `name: ${quoted}`));
  edit('web/index.html', (text) => text.replace(/<title>.*<\/title>/, () => `<title>${html}</title>`));
  edit('README.md', (text) => text.replace(/^# .*/, () => `# ${name}`));
  edit('package.json', (text) => text.replace('"name": "business-template"', `"name": "${slug}"`));
  edit('package-lock.json', (text) => text.replaceAll('"name": "business-template"', `"name": "${slug}"`));
  edit(
    'docker-compose.yml',
    (text) => `name: ${slug}\n${text.replace(/127\.0\.0\.1:\d+:5432/, `127.0.0.1:${port}:5432`)}`,
  );
  fs.writeFileSync(inTarget('.env.example'), usePort(fs.readFileSync(inTarget('.env.example'), 'utf8')));
  // New secrets for every project
  fs.copyFileSync(inTarget('.env.example'), inTarget('.env'));
  edit('.env', (text) =>
    text
      .replace(/^JWT_SECRET=.*/m, `JWT_SECRET=${secret()}`)
      .replace(/^# TOTP_KEY=.*/m, `TOTP_KEY=${secret()}`)
      .replace(/^ADMIN_PASSWORD=.*/m, `ADMIN_PASSWORD=${randomBytes(12).toString('base64url')}`),
  );
  execFileSync('git', ['init', '-q', '-b', 'main'], { cwd: target });

  console.log(`Made "${name}" in ${target}${noShop ? ', without the shop' : ''}.
Database port: ${port}. The password of the first admin is in .env, after ADMIN_PASSWORD.

Next:
  cd "${target}"
  npm ci
  npm run db:up
  npm run db:setup
  npm run dev`);
}

main().catch((error) => stop(`${error.message}\nThe new folder is not complete: ${target}`));
