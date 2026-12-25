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
