# Backups are encrypted to a key only Nicolás has, and kept in a private GitHub repo

Neon's free plan only goes back 6 hours, so a daily job in the private repo `hub-backups` copies the Hub's database and keeps each copy for 90 days as an artifact. The job encrypts to a public key, so neither GitHub nor whoever gets into the job can open the copies. We compared it in issue #35 with Backblaze B2 and Cloudflare R2, which do not depend on GitHub but need one more account and secret, and with Vercel Blob, where losing one account could lose both the database and its copies.

The Hub itself tells the Administrator when the last copy is too old. An outside service would also email, but would be one more account to look after.

## Consequences

- Without the private key no copy can be opened, and nobody can recover it. It is in Nicolás's password manager and nowhere else.
- Losing the GitHub account loses the copies, but not the database.
- What a Member deletes stays in the encrypted copies for up to 90 days.
- If the copies stop, Nicolás learns it on entering the Hub. GitHub emails only when a run fails, not when it never starts.
- Restoring brings back whoever was removed after the copy, so the Members have to be checked before anyone enters.
