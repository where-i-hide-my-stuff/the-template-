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

## What is in the template

**Accounts:** register, sign in and out, email verification, password reset and change, email change,
two-factor login with backup codes, data export, account deletion, admin user management.

**Security:** roles checked on the server, routes locked by default, bcrypt, secure cookies, CSRF checks,
input validation, security headers, rate limits, account pause after wrong passwords, audit log.

**Shop basics:** item pictures, orders with delivery and payment details, order emails, contact form,
emails in English and Arabic.

**Data:** migrations, items example, orders example with owner checks and transactions,
database timeouts, backup and restore commands.

**Running it:** versioned API (`/api/v1`), one error format, request logs with IDs, health check,
API documentation in development, Dockerfile, CI (lint, build, tests, audit, secret and code scans),
weekly dependency update requests.

| Route | Access |
|---|---|
| `POST /api/v1/auth/register`, `/api/v1/auth/login` | Anyone |
| `POST /api/v1/auth/logout` | Signed in |
| `GET /api/v1/auth/me` | Signed in |
| `POST /api/v1/auth/password` | Signed in |
| `GET /api/v1/users?page=1&limit=20` | Admin |
| `PATCH /api/v1/users/:id` (`role`, `disabled`) | Admin |
| `GET /api/v1/users/audit?page=1&limit=20` (newest first) | Admin |
| `GET /api/v1/health` | Anyone |
| `POST /api/v1/auth/verify`, `/forgot`, `/reset`, `/email/confirm` | Anyone |
| `POST /api/v1/auth/email` (change email) | Signed in |
| `POST /api/v1/orders/:id/cancel` | Owner, while new |
| `GET`, `POST /api/v1/orders`, `GET /api/v1/orders/:id` | Signed in (own orders; staff see all) |
| `PATCH /api/v1/orders/:id` (`status`) | Admin, staff |
| `GET /api/v1/items?page=1&limit=20` (returns `items` and `hasMore`) | Anyone |
| `GET /api/v1/items/:id` | Anyone |
| `GET /api/v1/orders/payment-info` | Signed in |
| `GET /api/v1/items/:id/image` | Anyone |
| `PUT` (`data`: base64 JPEG, PNG or WebP, up to 2 MB), `DELETE /api/v1/items/:id/image` | Admin, staff |
| `POST /api/v1/contact` | Anyone |
| `GET /api/v1/contact`, `DELETE /api/v1/contact/:id` | Admin, staff |
| `POST /api/v1/items`, `PATCH` and `DELETE /api/v1/items/:id` (delete needs `?version=`) | Admin, staff |

## Still to do

**Now**
- [ ] Check that CI is green in the Actions tab
- [ ] Review the Dependabot updates (`actions/checkout` and `actions/setup-node`) and merge them if CI passes
- [ ] Click through every screen: register, verify email, reset password, two-factor login, users, items, orders
- [ ] Send a real email with your SMTP service
- [ ] Delete the old `fixes-from-list` branch if nothing else needs it

**Before the first live project (needs a host)**
- [ ] Hosting, domain and HTTPS redirect
- [ ] Automatic backups stored elsewhere, and a restore test on the host
- [ ] Error monitoring, uptime alerts and cost alerts
- [ ] A rollback practised once
- [ ] Security test of the deployed site

**Later**
- [ ] Refresh tokens (now one session of up to 1 day)

## Adding a feature

Copy the items example:

1. Add a model to `schema.prisma` and a migration. Migrations run in alphabetical order, and `10_` comes before
   `1_`: name the next ones `a01_...`, `a02_...`.
2. Copy the `api/src/items/` folder: module, controller (routes and roles),
   service (database code) and DTO (input rules).
3. Add the new module to `app.ts`.
4. Add a screen like `web/src/Items.tsx`, and a test.

Limit a route or a controller with `@Roles(...)`. When users own records, check
ownership on every read and change.

    api/src/auth       sign-in and roles
    api/src/users      user management
    api/src/orders     example with owned records
    api/src/mail       sending email, and its texts in English and Arabic
    api/src/contact    contact form messages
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

    npm ci
    npm run build
    npm run db:deploy -w api
    npm start

`npm start` always runs in production mode. Or build the `Dockerfile`, which applies migrations at start.
One server serves both the API and the built website. Put it behind HTTPS: the login cookie needs it.

| Setting | Value |
|---|---|
| `DATABASE_URL` | Your production database |
| `JWT_SECRET` | 32+ random characters, different from development |
| `TOTP_KEY` | Another long random value; it encrypts two-factor secrets |
| `APP_ORIGIN` | The public address, for example `https://example.com` |
| `HOST` | `0.0.0.0` on most hosts. Already set in the Dockerfile |
| `PORT` | Only if your host does not set it (default 3000) |
| `TRUST_PROXY` | Number of proxies in front, usually `1` |
| `SMTP_URL`, `MAIL_FROM` | From your email service. Needed, unless `REQUIRE_EMAIL_VERIFICATION=false` |
| `ORDER_EMAIL`, `CONTACT_EMAIL` | Who hears about new orders and messages (default: `ADMIN_EMAIL`) |
| `PAYMENT_TRANSFER_INSTRUCTIONS` | Where to send a transfer. Empty means cash on delivery only |
| `CURRENCY`, `MAIL_LANGUAGE` | For emails: for example `USD`, and `en` or `ar` for emails to the business |

Create the first admin with `node --env-file-if-exists=.env api/dist/seed.js`
(needs `ADMIN_EMAIL` and `ADMIN_PASSWORD`).

## Changing secrets

- `JWT_SECRET`: replace it and restart. Everyone signs in again. If `TOTP_KEY` was never set,
  first set `TOTP_KEY` to the old `JWT_SECRET`, or two-factor login stops working.
- `TOTP_KEY`: changing it breaks two-factor login for everyone. Each user has to set it up again.
- Database and email passwords: create the new one, update the settings, restart, then delete the old one.

## Email

New accounts confirm their email before signing in, and can reset a forgotten password.
In development, without `SMTP_URL`, emails are printed in the terminal: open the link from there.
In production the app does not start without `SMTP_URL` and `MAIL_FROM`, because nobody could
confirm a new account. Set them from any email service, or set
`REQUIRE_EMAIL_VERIFICATION=false` to skip confirmation.

## Records that belong to a user

Copy `api/src/orders/`: take the owner from the signed-in user (never from the request),
filter every read and change by owner, and use `$transaction` when several rows must
be saved together. The orders screen is `web/src/Orders.tsx`.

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

## Staging and deployment

After all checks pass on `main`, CI publishes a Docker image to GitHub's registry (`ghcr.io`),
tagged with the commit and `staging`. To deploy it automatically:

1. On your host, create a staging app that runs the `:staging` image, with its own database and secrets.
2. In the GitHub repository, add the host's deploy hook as the secret `STAGING_DEPLOY_HOOK`.
3. For production, make a second app that runs the `:production` image, and add `PRODUCTION_DEPLOY_HOOK`.

To release, open Actions, choose "Deploy to production" and give the commit you tested on staging.
The same image is deployed; it is not built again. Database migrations run when it starts.

To go back, run it again with the older commit. This brings back the code only, not the database.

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

## Email delivery

Emails are saved in the database until they are sent, so a restart does not lose them.
A failed email is tried again for about 2.5 hours, then dropped and logged.

## Lost authenticator

Sign in with a backup code. Without one, after checking who is asking, run in the database:

    UPDATE "User" SET "totpEnabled" = false, "totpSecret" = NULL WHERE email = 'admin@example.com';

Sessions end after 30 idle minutes (one day at most). Five wrong passwords pause an account for a short time. A browser that already signed in to it is
not paused.
Outside development, admins must turn on two-factor login to use admin features.
