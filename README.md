# Business Template

A starting point for business web apps (shops, restaurants, repair shops, small services).
It provides login and user roles, so a new project starts from a working base.

## Stack

| Part | Tools |
|---|---|
| Frontend | React, TypeScript, Vite |
| Backend | NestJS on Node.js, REST API |
| Database | PostgreSQL 17, Prisma |
| Tooling | npm workspaces, Docker Compose, Node test runner |

## What works today

- Register, sign in and sign out (logout cancels the token)
- Roles: ADMIN, STAFF, CUSTOMER (STAFF has no permissions of its own yet)
- Admin-only, paginated user list (API only, no screen yet)
- Input validation, rate limiting, security headers, CSRF checks
- Health check and API tests

## Getting started

Needs Node 22 or newer and Docker.

    npm ci
    copy .env.example .env      (Linux/macOS: cp)

In `.env`, set `JWT_SECRET` (32+ random characters) and `ADMIN_PASSWORD` (12+ characters).

    npm run db:up
    npm run db:setup
    npm run dev

Open http://localhost:5173.

For a new project offline, copy the folder without `node_modules` and run `npm ci --offline`.
The packages and the database image must have been downloaded once before.

## API

| Route | Access |
|---|---|
| `POST /api/auth/register` | Anyone |
| `POST /api/auth/login` | Anyone |
| `POST /api/auth/logout` | Signed in |
| `GET /api/auth/me` | Signed in |
| `GET /api/auth/users?page=1&limit=20` | Admin |
| `GET /api/health` | Anyone |
| `GET /api/items?page=1&limit=20` | Signed in |
| `POST /api/items` | Admin, staff |
| `PATCH /api/items/:id` | Admin, staff |
| `DELETE /api/items/:id` | Admin, staff |

## Adding a feature

Copy the items example: a model in `schema.prisma` and a migration, `api/src/items.ts`
(register the controller in `app.ts`), `web/src/Items.tsx` and a test.
Every route requires sign-in unless marked `@Public()`. Limit a route or a whole
controller with `@Roles(...)`.

## Project layout

    api/src        backend code
    api/prisma     database schema and migrations
    api/test       API tests
    web/src        frontend code

## Tests

Use a separate test database, with migrations applied:

    set TEST_DATABASE_URL=postgresql://...   (Linux/macOS: export)
    npm test -w api

## Roadmap

Next features
- [ ] Items (products, services or menu items)
- [ ] Customers and contact history
- [ ] Orders with totals and status
- [ ] Dashboard with sidebar and role-based pages
- [ ] User management screen and password change
- [ ] One settings file for business name, logo and colors

Quality and security
- [ ] GitHub Actions workflow (build, tests, dependency audit)
- [ ] Central error handling
- [ ] Frontend tests

Before going live
- [ ] HTTPS and frontend security headers
- [ ] Production settings and a Dockerfile
- [ ] Automatic backups and a tested restore
- [ ] Monitoring, alerts and a rollback plan

Later ideas
- [ ] Password reset by email
- [ ] Payments
- [ ] Appointment booking
- [ ] Multiple branches

## Gaps from a book review

Not covered by the roadmap above, or only partly. Chapter numbers show where to read more.

API design (*Designing Web APIs*)
- [ ] Machine-readable error codes, so the frontend does not match on message text (ch. 4)
- [ ] API versioning, for example `/api/v1`, and a rule for breaking changes (ch. 7)
- [ ] Rate limits beyond register and login; other routes have none (ch. 6)
- [ ] List responses that say whether more pages exist, and paging in the Items screen, which shows only the first 100 (ch. 6)
- [ ] API documentation with request bodies, responses and errors (ch. 9)

Engineering practice (*Software Engineering at Google*)
- [ ] Style rules enforced by a linter and formatter (ch. 8)
- [ ] A short code review checklist for changes (ch. 9)
- [ ] Unit tests and a rate limit test, alongside the API tests (ch. 11-12)
- [ ] A routine for updating dependencies (ch. 21)

Data (*Designing Data-Intensive Applications*)
- [ ] When orders are added, save each order and its lines in one transaction (ch. 7)

## Basics for every project

This is the standard to reach, not a list of what is already done.

**Design**
- [ ] One design system: colors, fonts, spacing and buttons
- [ ] Clear visual hierarchy; no generic templates, heavy gradients, glows or glass effects
- [ ] Real, on-brand images and a few calm micro-interactions
- [ ] Works on phones with no sideways scrolling

**Accessibility**
- [ ] Labels on form fields and clear button names
- [ ] Keyboard use, visible focus, good contrast and alt text

**Content**
- [ ] Say what you sell, with one clear action per page
- [ ] Only true numbers, reviews and claims

**Legal (check local law)**
- [ ] Privacy policy, terms and business details
- [ ] Cookie and refund policies where needed
- [ ] Collect only necessary data; use only images you have rights to

**Launch**
- [ ] Page titles, descriptions, preview image, favicon, sitemap and robots.txt
- [ ] Custom 404 page, no broken links, compressed images, speed checked
- [ ] HTTPS, spam protection and analytics with consent where required

**Useful sites:** watermelon.sh (components), supahero.io (hero ideas), designspells.com (details)

## Missing from the backend

- [ ] CI that runs tests and the dependency audit
- [ ] Password reset and email sending
- [ ] Email verification (registration reveals whether an email exists)
- [ ] Two-factor login
- [ ] HTTPS redirect and security headers for the web page
- [ ] Correct proxy setting for rate limits, and a production start command
- [ ] Automatic backups and a tested restore
- [ ] Error monitoring and downtime alerts
- [ ] Rollback plan
- [ ] Central error handling
- [ ] Items database code moved into a service
- [ ] Ownership checks, once users have their own records
- [ ] Payments, uploads, caching and background jobs, when a project needs them
