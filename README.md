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
- [x] Admin-only paginated user list (API only, no screen)

**Security**
- [x] Password hashing (bcrypt, 72-byte limit) and secure login cookie
- [x] Input validation, unknown fields rejected, CSRF checks
- [x] Security headers on the API
- [x] Rate limits on register and login only

**Data and examples**
- [x] Database migrations, first-admin setup, health check
- [x] Feature folders, with the database code in services
- [x] Items: list, view, create, edit, delete, with protection against overwriting edits
- [x] API tests, with a separate test database required
- [x] Basic sign-in and login logs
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
| `GET /api/auth/users?page=1&limit=20` | Admin |
| `GET /api/health` | Anyone |
| `GET /api/items?page=1&limit=20` (returns `items` and `hasMore`) | Signed in |
| `GET /api/items/:id` | Signed in |
| `POST /api/items`, `PATCH` and `DELETE /api/items/:id` | Admin, staff |

## Not done (backend)

**Accounts**
- [ ] Email verification (until then, registration reveals whether an email exists)
- [ ] Email sending and password reset
- [ ] Password change and account deletion
- [ ] Admin changes roles and disables users
- [ ] Two-factor login and backup codes
- [ ] Data export

**Security and structure**
- [ ] Rate limits on the other routes
- [ ] Central error handling with error codes
- [ ] Request logging with request IDs, and an audit log
- [ ] Database timeouts
- [ ] Secret rotation notes
- [ ] API documentation and versioning

**Quality**
- [ ] Linter and formatter
- [ ] Unit tests and more API tests, including rate limits
- [ ] Code review checklist and a dependency update routine
- [ ] Secret scan (Gitleaks), code scan (Semgrep) and a threat model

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

## For each project: frontend

- [ ] Business name, logo, colors and one design system
- [ ] Dashboard with sidebar and role-based pages, user management screen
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
- [ ] Automatic backups, a tested restore and a rollback plan
- [ ] Error monitoring, uptime alerts and cost alerts
- [ ] Privacy policy, terms and business details; cookie and refund policies where needed
- [ ] Spam protection, and analytics with consent where required
- [ ] Collect only necessary data; use only images you have rights to
- [ ] Security test of the deployed site

## When a project needs it

Customers and contact history, orders (save each order and its lines in one transaction),
payments, appointment booking, multiple branches, business settings, uploads,
caching and background jobs, passkeys.
