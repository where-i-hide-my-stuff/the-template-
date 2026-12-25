# Business Template

React + NestJS + PostgreSQL + Prisma, with login and roles (ADMIN, STAFF, CUSTOMER).

Needs Node 22 or newer, and Docker.

First time (online):
    npm ci
    copy .env.example .env      (Linux/macOS: cp), then edit the values
    npm run db:up
    npm run db:setup
    npm run dev                 open http://localhost:5173

New project later (offline): copy this folder without node_modules, then run `npm ci --offline`.

Tests (use a separate test database): `npm test -w api`

Before going live: serve over HTTPS with HTTP redirected, remove NODE_ENV=development,
set APP_ORIGIN, serve web/dist with security headers, set up backups and alerts,
and configure Express "trust proxy" if a proxy sits in front (rate limits use the client IP).
