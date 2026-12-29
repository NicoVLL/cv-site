# nicolaslara.cl

My personal website, at [nicolaslara.cl](https://nicolaslara.cl), in Spanish and English: a page about me
and my CV. It will grow from there.

The domain language lives in `CONTEXT.md` and architectural decisions in `docs/adr/`. The CV
is also offered as a one-page PDF.

## Install

You need [Bun](https://bun.sh) 1.4.5, the release pinned in `package.json`. Bun installs the
packages, runs the scripts and tests, and builds and serves the Site.

```sh
bun install
```

## Run

```sh
bun run dev      # development server at http://localhost:3000
```

To run the production Site:

```sh
bun run build    # generates the PDFs, then builds the Site
bun run start    # serves it at http://localhost:3000
```

`next` must run with `bun --bun`, as the scripts do; otherwise it runs on Node, and the Site
refuses to start. `/api/runtime` answers with the Bun version that is serving the Site.

## Test

```sh
bun run typecheck    # also fails if a label is missing in one language
bun run test:content # the content module
bun run build
bun run test         # browser tests against the production build
```

The browser tests need Playwright's Chromium once per machine:

```sh
bun --bun playwright install --only-shell chromium
```

Use these scripts, not a plain `bun test`: the browser tests use Playwright's runner. GitHub Actions
runs the same checks on every pull request.

## Deploy

Vercel publishes `main` and gives every pull request a preview. `vercel.json` makes it serve the Site
with Bun 1.4.x; do not add `engines.node` to `package.json`, which makes Vercel go back to Node.

## Where things are

- `content/career-record.yaml`: every fact, in Spanish and English. `content/cv.yaml`: what the CV
  shows, and in which order.
- `content/home.yaml`: the text of the Home. `src/content/home.ts` reads it.
- `src/content/cv.ts`: turns both files into the CV in one language. Nothing else reads them.
  `src/content/problems.ts` checks them first; any mistake stops the build with a list of all of them.
- `src/app/`: pages. `src/proxy.ts` sends `/` to the visitor's language.
- `src/app/site.css`: the design, "Una tinta", explained in issue #8. `src/fonts/`: its typeface,
  which the CV PDF shares.
- `src/addresses.ts`: the Site's public addresses, for search engines and shared links.
- `messages/`: interface labels, one file per language.
- `pdf/`: Typst template of the CV PDF. `pdf/build.ts` fills it in with the CV in each
  language and writes to `public/pdf/`, which is not committed. If a PDF is not exactly one page, the
  build fails.
- `tests/content/`: content module tests. `tests/browser/`: browser tests.
