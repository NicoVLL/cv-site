# nicolaslara.cl

My personal website, at [nicolaslara.cl](https://nicolaslara.cl), in Spanish and English: a page about me
and my CV. It will grow from there.

This repo holds two apps that are published separately:

- **The Site** (`apps/site`), public at `nicolaslara.cl`.
- **The Hub** (`apps/hub`), a private place for me and the people I invite. It is only a placeholder for
  now.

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
bun run typecheck    # also fails if a label is missing in one language
bun run test:content # the Site's content module
bun run build
bun run test         # browser tests against the production builds
```

To check only one, run its script from its folder, or with `bun run --filter site test`.

The browser tests need Playwright's Chromium once per machine. From `apps/site`:

```sh
bun --bun playwright install --only-shell chromium
```

Use these scripts, not a plain `bun test`: the browser tests use Playwright's runner. GitHub Actions
runs the same checks on every pull request.

## Deploy

Each app is its own Vercel project, connected to this repo with its folder as the Root Directory.
Vercel publishes `main` and gives every pull request a preview. The `vercel.json` of each app makes
Vercel serve it with Bun 1.4.x; do not add `engines.node` to a `package.json`, which makes Vercel go
back to Node.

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
