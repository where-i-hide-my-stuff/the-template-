# Business Template

A general backend for business websites, with a simple website on top. Take it, give it a name,
and add what the business needs.

**Stack:** React, TypeScript and Vite · NestJS REST API · PostgreSQL 17 and Prisma ·
npm workspaces, Docker Compose, Node test runner

<!-- template-only:start -->
## Start a new project

Needs Node 22.18 or newer, Git and Docker. In this folder:

    npm run new-project -- ../my-clinic "My Clinic" --no-shop

Leave out `--no-shop` for a business that sells things: then items and orders are included.

This makes a new folder with its own name, secrets, admin password and database port. It prints the next
step. This template is not changed. In the new `.env`, set `ADMIN_EMAIL` to your own address before the first `npm run up`.
<!-- template-only:end -->

## Getting started

Needs Node 22 or newer and Docker.

    npm run up

This one command makes `.env` with new secrets, installs the packages, starts the database, updates its tables,
makes the first admin and runs the website. Steps already done are skipped, and data is never deleted.
The admin's email and password are in `.env`. To use your own address, copy `.env.example` to `.env` and
fill it in first. After an update that changes packages, run `npm ci` before it.

Step by step it is: `npm ci`, `npm run db:up`, `npm run db:setup`, `npm run dev`.

Open http://localhost:5173. If the database port is taken, change it in both
`docker-compose.yml` and `DATABASE_URL`.

Offline, use `npm ci --offline`. The packages and database image must have been downloaded once before.

## What is in the template

**Accounts:** register, sign in and out, email verification, password reset and change, email change,
two-factor login with backup codes, data export, account deletion, admin user management.

**Security:** roles checked on the server, routes locked by default, bcrypt, secure cookies, CSRF checks,
input validation, security headers, rate limits, account pause after wrong passwords, audit log.

**Messages:** contact form, emails in English and Arabic, saved until they are sent.

<!-- shop-only:start -->
**Shop:** items with pictures, orders with delivery and payment details, order emails.
<!-- shop-only:end -->

**Data:** migrations, long lists in pages, rules in the database, database timeouts, backup and restore commands.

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
| `POST /api/v1/contact` | Anyone |
| `GET /api/v1/contact`, `DELETE /api/v1/contact/:id` | Admin, staff |

<!-- shop-only:start -->
| Shop route | Access |
|---|---|
| `POST /api/v1/orders/:id/cancel` | Owner, while new |
| `GET`, `POST /api/v1/orders`, `GET /api/v1/orders/:id` | Signed in (own orders; staff see all) |
| `PATCH /api/v1/orders/:id` (`status`) | Admin, staff |
| `GET /api/v1/items?page=1&limit=20` (returns `items` and `hasMore`) | Anyone |
| `GET /api/v1/items/:id` | Anyone |
| `GET /api/v1/orders/payment-info` | Signed in |
| `GET /api/v1/items/:id/image` | Anyone |
| `PUT` (`data`: base64 JPEG, PNG or WebP, up to 2 MB), `DELETE /api/v1/items/:id/image` | Admin, staff |
| `POST /api/v1/items`, `PATCH` and `DELETE /api/v1/items/:id` (delete needs `?version=`) | Admin, staff |
<!-- shop-only:end -->

## Still to do

**Now**
- [ ] Check that CI is green in the Actions tab
- [ ] Review the Dependabot updates (`actions/checkout` and `actions/setup-node`) and merge them if CI passes
- [ ] Click through every screen: register, verify email, reset password, two-factor login, users, messages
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

`api/src/contact/` is a small example.
<!-- shop-only:start -->
`api/src/shop/` is a larger one: records with an owner, pictures, and changes that belong together.
<!-- shop-only:end -->

1. Add a model to `schema.prisma` and a migration. Migrations run in alphabetical order, and `10_` comes before
   `1_`: name the next ones `a05_...`, `a06_...`.
2. Make a folder in `api/src/`: module, controller (routes and roles), service (database code) and
   DTO (input rules).
3. Add the new module to `app.ts`.
4. Does it keep personal data, or need a daily job? Say so in `Features`, as `contact.data.ts` does.
   Then "download my data", account deletion and the daily cleanup include it.
5. Add a screen in `web/src/Dashboard.tsx`, and a test. A page with its own address also goes in the list in
   `api/src/common/website.ts`, or it answers 404.

Limit a route or a controller with `@Roles(...)`. When users own records, check
ownership on every read and change.

The general parts never use code of a feature. A test checks this, so a feature can always be removed.

    api/src/auth       general: sign-in and roles
    api/src/users      general: user management
    api/src/mail       general: sending email, and its texts in English and Arabic
    api/src/database   general: database connection
    api/src/common     general: shared helpers
    api/src/contact    feature: contact form messages
    api/src/shop       feature: items and orders (shop-only)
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
| `CONTACT_EMAIL` | Who hears about new messages (default: `ADMIN_EMAIL`) |
| `MAIL_LANGUAGE` | `en` or `ar`, for emails to the business |

<!-- shop-only:start -->
| Shop setting | Value |
|---|---|
| `ORDER_EMAIL` | Who hears about new orders (default: `ADMIN_EMAIL`) |
| `PAYMENT_TRANSFER_INSTRUCTIONS` | Where to send a transfer. Empty means cash on delivery only |
| `CURRENCY` | For emails, for example `USD` |
<!-- shop-only:end -->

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

Take the owner from the signed-in user (never from the request),
filter every read and change by owner, and use `$transaction` when several rows must
be saved together. Someone else's record answers 404.

<!-- shop-only:start -->
Example: `api/src/shop/orders/` and `web/src/shop/Orders.tsx`.
<!-- shop-only:end -->

## Errors

Every error has the same shape; `errors` appears only for invalid input:

    { "statusCode": 400, "code": "BAD_REQUEST", "message": "Invalid input", "requestId": "...", "errors": ["email must be an email"] }

A known problem has its own `code`, such as `WRONG_LOGIN` or `BAD_LINK`. Codes stay the same when the
text changes, so use them to translate messages.

## Long lists

Every list answers with `items` and `hasMore`. For the next page send the id of the last row:
`?after=120&limit=20`. This stays fast in long lists. `?page=2` also works, and gets slower on late pages.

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

No Docker image is stored on GitHub. The host makes the app from the code, with the `Dockerfile` or the
commands under "Production". Database migrations run when the `Dockerfile` version starts.

1. On your host, create a staging app from this repository, with its own database and secrets.
   Turn off the host's own automatic deploys, so only tested code goes out.
2. In the GitHub repository, add the host's deploy hook as the secret `STAGING_DEPLOY_HOOK`.
   CI calls it after all checks pass on `main`.
3. For production, make a second app without automatic deploys. After testing on staging, deploy the same
   commit from the host's own page.

To go back, deploy the older commit. This brings back the code only, not the database.

## Going back after a bad update

1. Back up the database before every update (`npm run db:backup`, or your host's backup).
2. If only the code is wrong, run the previous version again (your host's "rollback", or `git revert`).
3. If a migration damaged data, stop the app, restore the backup, then run the previous version.
   Data saved after the backup is lost, so update at a quiet time.

If a migration stopped halfway because of old data, nothing of it was saved. Correct the data, run
`npx prisma migrate resolve --rolled-back <migration name>` in `api`, then deploy again.

Never edit a migration that already ran. Fix it with a new one.

<!-- shop-only:start -->
## Orders and duplicates

Each order is sent with a `requestId` (a new UUID). Sending the same one again returns the first
order, so a double click or a retry cannot order twice. "Paid" is set by staff; with online
payment, set it only from the payment company's signed confirmation.

Staff move an order from new to paid to delivered. A cash order can go straight to delivered, because
the money is collected at the door. A delivered order cannot be changed. An account with a new or paid
order cannot be deleted, so the delivery details are not lost.
<!-- shop-only:end -->

## Email delivery

Emails are saved in the database until they are sent, so a restart does not lose them.
A failed email is tried again for about 2.5 hours, then dropped and logged.

## Lost authenticator

Sign in with a backup code. Without one, after checking who is asking, run in the database:

    UPDATE "User" SET "totpEnabled" = false, "totpSecret" = NULL WHERE email = 'admin@example.com';

Sessions end after 30 idle minutes (one day at most). Five wrong passwords pause an account for a short time. A browser that already signed in to it is
not paused.
Outside development, admins and staff must turn on two-factor login (`REQUIRE_ADMIN_2FA`). Until then they are
treated as customers.
