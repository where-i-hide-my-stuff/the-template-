# Business Template

A base for business web apps (shops, restaurants, repair shops, small services).
The goal: the backend is ready to reuse, and each new project mainly needs its own
frontend and business features.

**Stack:** React, TypeScript and Vite · NestJS REST API · PostgreSQL 17 and Prisma ·
npm workspaces, Docker Compose, Node test runner

## Getting started

Needs Node 22 or newer and Docker.

    npm ci
    copy .env.example .env      (Linux/macOS: cp)

In `.env`, set `JWT_SECRET` (32+ random characters), `ADMIN_EMAIL` and
`ADMIN_PASSWORD` (12+ characters).

    npm run db:up
    npm run db:setup
    npm run dev

Open http://localhost:5173. If port 5432 is taken, change it in both
`docker-compose.yml` and `DATABASE_URL`.

For a new project offline, copy the folder without `node_modules` and run `npm ci --offline`.
The packages and database image must have been downloaded once before.

## Done (in the code now)

**Accounts and access**
- [x] Register, sign in, sign out (logout cancels the token)
- [x] Roles ADMIN, STAFF, CUSTOMER, checked on the server
- [x] Every route needs sign-in unless marked `@Public()`
- [x] Password change (signs out other devices)
- [x] Email verification and password reset by one-time link
- [x] Admin screen to list users, change roles and disable accounts

**Security**
- [x] Password hashing (bcrypt, 72-byte limit) and secure login cookie
- [x] Input validation, unknown fields rejected, CSRF checks
- [x] Security headers on the API
- [x] Rate limits on every route, stricter on sign-in and email routes

**Data and examples**
- [x] Database migrations, first-admin setup, health check
- [x] Feature folders, with the database code in services
- [x] Items: list, view, create, edit, delete, with protection against overwriting edits
- [x] API tests, with a separate test database required
- [x] One error format for every error
- [x] Database backup and restore commands
- [x] One log line per request, with a request ID
- [x] Database query timeouts
- [x] Orders example: users see only their own, saved in one transaction
- [x] Linter, formatter, unit and API tests
- [x] API documentation page in development
- [x] Huge item IDs are refused instead of causing a server error

**Running and delivery**
- [x] Production start command, `PORT`, proxy setting and Dockerfile
- [x] One server for the API and the built website in production
- [x] CI workflow: build, tests, migration check, dependency audit and Docker start

| Route | Access |
|---|---|
| `POST /api/auth/register`, `/api/auth/login` | Anyone |
| `POST /api/auth/logout` | Signed in |
| `GET /api/auth/me` | Signed in |
| `POST /api/auth/password` | Signed in |
| `GET /api/users?page=1&limit=20` | Admin |
| `PATCH /api/users/:id` (`role`, `disabled`) | Admin |
| `GET /api/health` | Anyone |
| `POST /api/auth/verify`, `/forgot`, `/reset`, `/email/confirm` | Anyone |
| `POST /api/auth/email` (change email) | Signed in |
| `POST /api/orders/:id/cancel` | Owner, while new |
| `GET`, `POST /api/orders`, `GET /api/orders/:id` | Signed in (own orders; staff see all) |
| `PATCH /api/orders/:id` (`status`) | Admin, staff |
| `GET /api/items?page=1&limit=20` (returns `items` and `hasMore`) | Signed in |
| `GET /api/items/:id` | Signed in |
| `POST /api/items`, `PATCH` and `DELETE /api/items/:id` | Admin, staff |

## Not done (backend)

**Accounts**
- [x] Account deletion (personal data erased, order records kept)
- [x] Two-factor login (screen shown to admins)
- [x] Two-factor backup codes
- [x] Data export

**Security and structure**
- [x] Audit log for account and user changes (`GET /api/users/audit`)
- [ ] Secret rotation notes
- [ ] API versioning

**Quality**
- [ ] Code review checklist and a dependency update routine
- [ ] Secret scan (Gitleaks) and code scan (Semgrep) in CI
- [x] Threat model (`THREAT_MODEL.md`)

## Adding a feature

Copy the items example:

1. Add a model to `schema.prisma` and a migration.
2. Copy the `api/src/items/` folder: module, controller (routes and roles),
   service (database code) and DTO (input rules).
3. Add the new module to `app.ts`.
4. Add a screen like `web/src/Items.tsx`, and a test.

Limit a route or a controller with `@Roles(...)`. When users own records, check
ownership on every read and change.

    api/src/auth       sign-in and roles
    api/src/users      user management
    api/src/orders     example with owned records
    api/src/mail       sending email
    api/src/items      example feature
    api/src/database   database connection
    api/src/common     shared helpers
    api/prisma     database schema and migrations
    api/test       API tests
    web/src        frontend code

## Tests

With the database running (`npm run db:up`):

    npm test

This creates and migrates a separate test database (your database name plus `_test`)
and never touches your development data. Set `TEST_DATABASE_URL` to use another one.
CI runs the build, tests, migration check, audit and a Docker start on every push.

## Production

    npm run build
    npm run db:deploy -w api
    npm start

Or build the `Dockerfile`, which does the migrations at start. One server serves both
the API and the built website. Set `DATABASE_URL`, `JWT_SECRET`, `APP_ORIGIN` and,
behind a proxy, `TRUST_PROXY=1`. Put it behind HTTPS: the login cookie needs it.
Create the first admin with `node api/dist/seed.js` (needs `ADMIN_EMAIL` and `ADMIN_PASSWORD`).

## API documentation

With `npm run dev`, open http://localhost:5173/api/docs to see and try every route.
Sign in there with `POST /api/auth/login` first. It is switched off in production.
New input fields need `@ApiProperty()` to show up.

## Email

New accounts confirm their email before signing in, and can reset a forgotten password.
In development, without `SMTP_URL`, emails are printed in the terminal: open the link from there.
In production set `SMTP_URL` and `MAIL_FROM` from any email service, or set
`REQUIRE_EMAIL_VERIFICATION=false` to skip confirmation.

## Code style

    npm run lint
    npm run format

## Records that belong to a user

Copy `api/src/orders/`: take the owner from the signed-in user (never from the request),
filter every read and change by owner, and use `$transaction` when several rows must
be saved together. Orders have no screen yet.

## Errors

Every error has the same shape; `errors` appears only for invalid input:

    { "statusCode": 400, "code": "BAD_REQUEST", "message": "Invalid input", "requestId": "...", "errors": ["email must be an email"] }

## Backups

For the local Docker database (`npm run db:up`):

    npm run db:backup
    npm run db:restore -- backups/<file>.dump --yes

Restore overwrites the database. Backups are **not automatic**: schedule the backup
command on the server, copy the files to another machine, and test a restore now and then.
A hosted database needs the host's own backups.

## Default

What a good backend for a website needs. Checked = already in this template.

**Structure**
- [x] One folder per feature
- [x] Routes, business code and database kept apart
- [x] Settings and secrets in `.env`, not in the code
- [x] TypeScript strict mode
- [x] One error format

**Input and API**
- [x] All input checked, unknown fields refused
- [x] Users cannot set their own role
- [x] Correct status codes
- [x] Long lists split into pages
- [x] API documentation (development only)
- [ ] API versions

**Login and access**
- [x] Password hashing (bcrypt; Argon2 is stronger)
- [ ] Short login token with a refresh token (now one token for 1 day)
- [x] Safe cookies
- [x] Roles checked on the server, routes locked by default
- [x] Password change
- [x] Password reset and email verification
- [x] Users only see their own records (orders example)

**Security**
- [x] Security headers and CSRF protection
- [x] Rate limits on all routes
- [x] Dependency audit

**Data**
- [x] Migrations
- [x] Unique rules in the database
- [x] No silent overwrite when two people edit (items)
- [x] Transactions for changes that must succeed together
- [x] Database timeouts
- [x] Backup and restore commands
- [ ] Automatic backups stored elsewhere

**Testing and quality**
- [x] API tests for the main rules
- [x] Unit tests (a small start)
- [x] Build and tests on every push
- [x] Linter and formatter

**Running it**
- [x] Health check
- [x] Clean shutdown
- [x] Docker and a production start command
- [x] Request logs with IDs
- [ ] Error monitoring and alerts
- [ ] HTTPS, hosting and a rollback plan

## For each project: frontend

- [ ] Business name, logo, colors and one design system
- [ ] Dashboard with sidebar and role-based pages (the user screen is basic)
- [ ] Form labels, keyboard use, visible focus, contrast, alt text
- [ ] Works on phones, with no sideways scrolling
- [ ] Clear message and one main action per page; only true numbers and reviews
- [ ] Page titles, descriptions, preview image, favicon, sitemap, robots.txt
- [ ] 404 page, no broken links, compressed images, speed checked
- [ ] Paging for long lists, frontend tests

Ideas: watermelon.sh (components), supahero.io (hero sections), designspells.com (details)

## For each project: before going live

- [ ] Domain, HTTPS redirect and security headers for the web page
- [ ] Host settings and a staging environment
- [ ] Automatic off-server backups, a restore test on the real host and a rollback plan
- [ ] Error monitoring, uptime alerts and cost alerts
- [ ] Privacy policy, terms and business details; cookie and refund policies where needed
- [ ] Spam protection, and analytics with consent where required
- [ ] Collect only necessary data; use only images you have rights to
- [ ] Security test of the deployed site

## When a project needs it

Customers and contact history, orders (save each order and its lines in one transaction),
payments, appointment booking, multiple branches, business settings, uploads,
caching and background jobs, passkeys.

## Going back after a bad update

1. Back up the database before every update (`npm run db:backup`, or your host's backup).
2. If only the code is wrong, run the previous version again (your host's "rollback", or `git revert`).
3. If a migration damaged data, stop the app, restore the backup, then run the previous version.
   Data saved after the backup is lost, so update at a quiet time.

Never edit a migration that already ran. Fix it with a new one.

## Orders and duplicates

Each order is sent with a `requestId` (a new UUID). Sending the same one again returns the first
order, so a double click or a retry cannot order twice. "Paid" is set by staff; with online
payment, set it only from the payment company's signed confirmation.

## Lost authenticator

Sign in with a backup code. Without one, after checking who is asking, run in the database:

    UPDATE "User" SET "totpEnabled" = false, "totpSecret" = NULL WHERE email = 'admin@example.com';

Sessions end after 30 idle minutes (one day at most). Five wrong passwords pause an account for a short time.
Outside development, admins must turn on two-factor login to use admin features.
