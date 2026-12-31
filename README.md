# nicolaslara.cl

My personal website, at [nicolaslara.cl](https://nicolaslara.cl), in Spanish and English: a page about me
and my CV. It will grow from there.

This repo holds two apps that are published separately:

- **The Site** (`apps/site`), public at `nicolaslara.cl`.
- **The Hub** (`apps/hub`), a private place for me and the people I invite, who enter with Google. Each
  one keeps their plans there, in a month calendar, and their ideas for someday, and shares them with
  whom they choose.

The domain language lives in `CONTEXT.md` and architectural decisions in `docs/adr/`.

## Install

You need [Bun](https://bun.sh) 1.4.5, the release pinned in `package.json`. Bun installs the
packages, runs the scripts and tests, and builds and serves both apps.

```sh
bun install
```

## Run

```sh
bun run dev:site   # http://localhost:3000
bun run dev:hub    # http://localhost:3001
```

The Hub needs a database and its configuration in `apps/hub/.env.local`, which is not committed:

| Variable | What it is |
|---|---|
| `DATABASE_URL` | Its Postgres. `bun run --filter hub database` starts one on this computer and says its address |
| `HUB_SECRET` | At least 32 random characters, which sign the sessions: `openssl rand -base64 32` |
| `HUB_ADMINISTRATOR` | Google address of the first Administrator |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | The Google sign-in client |

Then `bun run --filter hub migrate` creates the tables and invites the first Administrator.

To run the production version of an app, build both and start one:

```sh
bun run build                 # also generates the CV PDFs
bun run --filter site start   # or hub
```

`next` must run with `bun --bun`, as the scripts do; otherwise it runs on Node, and the apps refuse
to start. The Site's `/api/runtime` answers with the Bun version that is serving it.

## Test

From the root, these check both apps:

```sh
bun run typecheck     # also fails if a label is missing in one language
bun run test:content  # the Site's content module
bun run test:calendar # what the Hub's calendar shows behind each dialog
bun run test:form     # what is written in the form of a Plan or an Idea, and what is refused
bun run test:plans    # who may enter the Hub, and who sees and changes its plans
bun run build
bun run test          # browser tests against the production builds
```

To check only one, run its script from its folder, or with `bun run --filter site test`.

The browser tests need Playwright's Chromium once per machine. From `apps/site`:

```sh
bun --bun playwright install --only-shell chromium
```

The Hub's tests start their own empty Postgres and a stand-in for Google, so they need no configuration.
`test:plans` also restores a backup, for which Docker has to be running.

Use these scripts, not a plain `bun test`: the browser tests use Playwright's runner. GitHub Actions
runs the same checks on every pull request.

## Deploy

Each app is its own Vercel project, connected to this repo with its folder as the Root Directory.
Vercel publishes `main` and gives every pull request a preview. The `vercel.json` of each app makes
Vercel serve it with Bun 1.4.x; do not add `engines.node` to a `package.json`, which makes Vercel go
back to Node.

On Vercel, the Hub has the variables of the table above. Previews have their own database and no Google,
so nobody can enter there. Each deployment of the Hub applies its new migrations before building.

## Back up and restore the Hub

Every day, the private repo [`hub-backups`](https://github.com/NicoVLL/hub-backups) runs
`.github/workflows/hub-backup.yml`, which copies the Hub's whole database except the open sessions. Each
copy is encrypted, is kept there as an artifact of its run, and is removed by GitHub after 90 days
(ADR-0007).

**If the copies stop**, the Hub tells the Administrator above the upcoming Plans once the last one is too
old. GitHub also emails when a run fails.

The programs are in a Docker image, so there is nothing else to install. From the root:

```sh
docker build --tag hub-backup apps/hub/backup
```

### Restore

1. In `hub-backups`, open the latest good run under Actions, download `hub-copy` and unzip it. In a
   terminal, go to the folder of `hub.dump.age`.
2. Create an empty database, such as a new Neon project, with the same version of Postgres or a newer
   one. Never restore over the one in use; the command refuses a database that has anything in it.
3. Run this. It asks for the private key and then for the address of the empty database, the one without
   `-pooler`. With no address, it only checks that the key opens the copy.

   ```sh
   docker run --rm -it -v "${PWD}:/copy" hub-backup restore-copy
   ```

4. Look at the `member` table before anyone enters: whoever was removed after the copy is there again.
5. In Vercel, set `DATABASE_URL` and `DATABASE_URL_UNPOOLED` of Production to the new database and deploy.
   Everyone has to enter again.
6. Let the copies be made from the new database, as below.

### Set up

These are only needed once, or to replace a key or a password.

- **The key.** This writes the public half to `apps/hub/backup/recipient.txt`, to commit, and shows the
  private one, to keep in the password manager; in PowerShell, add `| Set-Clipboard` to copy it without
  showing it. Older copies still need the older key.

  ```sh
  docker run --rm -v "${PWD}/apps/hub/backup:/copy" hub-backup new-key
  ```

- **The access.** With the address of the production database in the clipboard, run this in PowerShell. It
  gives `hub_backup`, who can only read and say when a copy was made, a new password, and saves its
  address as the secret of `hub-backups` without showing it.

  ```powershell
  $access = Get-Clipboard | docker run --rm -i hub-backup allow-copies
  if ($access) { $access | gh secret set HUB_DATABASE_URL --repo NicoVLL/hub-backups }
  ```

## Where things are

In `packages/design`, what makes both apps look like one place: colours, type, the top bar, the side
column and buttons, as explained in issue #29. `fonts/` has the typeface of the CV PDF and of the images
shown when a link is shared; the pages use the one of the visitor's system.

In `apps/site`:

- `content/career-record.yaml`: every fact, in Spanish and English. `content/cv.yaml`: what the CV
  shows, and in which order. `content/home.yaml`: the text of the Home.
- `src/content/cv.ts` and `src/content/home.ts`: turn those files into the CV and the Home in one
  language. Nothing else reads them. `src/content/problems.ts` checks them first; any mistake stops
  the build with a list of all of them.
- `src/app/`: pages. `src/proxy.ts` sends addresses without a language to the visitor's.
- `src/app/site.css`: the layout of the pages, on top of `packages/design`.
- `src/addresses.ts`: the Site's public addresses, for search engines and shared links.
- `messages/`: interface labels, one file per language.
- `pdf/`: Typst template of the CV PDF. `pdf/build.ts` fills it in with the CV in each
  language and writes to `public/pdf/`, which is not committed. If a PDF is not exactly one page, the
  build fails.
- `tests/content/`: content module tests. `tests/browser/`: browser tests.

In `apps/hub`:

- `src/session.ts`: who is making a request. `src/members.ts`: who may enter, and what only the
  Administrator may do. What pages and actions use to read or change private data checks by itself who
  is asking.
- `src/plans.ts`: Plans and Ideas, who sees and changes each one, and who keeps them when a Member is
  removed (ADR-0005). Nothing else reads them.
  An Idea is stored as a Plan with no date, so giving it one keeps everything else.
- `src/calendar.ts`: days as text, such as `2027-03-14`, so no time zone moves them. `src/today.ts`: what
  day it is, or was, where the device is.
- `src/calendar-view.ts`: the month and the selected day that stay behind a dialog, and the addresses that
  keep them. Nothing else writes the address of a month, a day or a dialog over them.
- `src/written-plan.ts`: what someone writes in the form of a Plan or an Idea: what the form shows, how long
  each text can be, and what it turns into, or why it is refused. The form, its pages and the actions all use it.
- `src/app/plans/`, `src/app/ideas/`: each dialog is a page of its own, drawn over the month in
  `src/components/planning.tsx`. In `src/app/members/`, the one that removes a Member is drawn over the
  list in `src/components/member-list.tsx`.
- `src/auth.ts`: Better Auth, which handles the sign-in with Google and the sessions (ADR-0006).
- `backup/`: the image that makes and restores the copies, one file per command. `src/backups.ts`: when the
  last one is too old.
- `src/database/migrations/`: the tables, as numbered SQL files. Once merged, a file never changes; the
  next change is a new one.
- `src/i18n/`: the language, remembered in a cookie. `messages/`: interface labels.
- `tests/calendar/`: tests of what the calendar shows. `tests/form/`: tests of what is written in the form.
  `tests/plans/`: tests of the Plans and Members modules. `tests/browser/`: browser tests, and
  `tests/server/` starts what they need.
