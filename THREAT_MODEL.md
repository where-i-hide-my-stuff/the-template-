# Threat model

A starting point. Review it for each project; it is not a security test.

| Threat | Protection now | Still open |
|---|---|---|
| Password guessing | bcrypt, rate limits | No per-account lockout; no bot check |
| Stolen session cookie | HttpOnly, Secure, SameSite, expiry, sign-out revokes | No idle timeout |
| Stolen admin password | Two-factor login with backup codes | Not forced for admins |
| Reading others' data | Server-side role and owner checks | Check every new feature |
| Injection and XSS | Prisma, input validation, React escaping | Review new raw queries or HTML |
| Cross-site requests | Origin and JSON checks | |
| Leaked secrets | `.env` ignored | Secret scan in CI not added yet |
| Database theft | Passwords and codes hashed | 2FA secrets are not encrypted |
| Lost data | Backup and restore scripts | Schedule off-site backups per site |
| Denial of service | Request limits | Needs host or CDN protection |
