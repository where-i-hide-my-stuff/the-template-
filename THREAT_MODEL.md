# Threat model

A starting point. Review it for each project; it is not a security test.

| Threat | Protection now | Still open |
|---|---|---|
| Password guessing | bcrypt, rate limits, account pause | No bot check |
| Stolen session cookie | HttpOnly, Secure, SameSite, idle timeout, sign-out revokes | A stolen active session lasts up to a day |
| Stolen admin password | Two-factor required for admins, backup codes, encrypted secrets | Admins can be tricked into giving a code |
| Reading others' data | Server-side role and owner checks | Check every new feature |
| Injection and XSS | Prisma, input validation, React escaping | Review new raw queries or HTML |
| Cross-site requests | Origin and JSON checks | |
| Leaked secrets | `.env` ignored | Secret scan in CI not added yet |
| Database theft | Passwords and codes hashed | The key must be kept apart from database backups |
| Lost data | Backup and restore scripts | Schedule off-site backups per site |
| Denial of service | Request limits | Needs host or CDN protection |
