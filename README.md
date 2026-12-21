# cv-site

My personal website. It starts with my CV, in Spanish and English, and will grow from there.

The domain language lives in `CONTEXT.md` and architectural decisions in `docs/adr/`. For now the
Site shows a placeholder and a test PDF; the CV comes next.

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
bun run build    # generates the PDF, then builds the Site
bun run start    # serves it at http://localhost:3000
```

`next` must run with `bun --bun`, as the scripts do; otherwise it runs on Node, and the Site
refuses to start. `/api/runtime` answers with the Bun version that is serving the Site.

## Test

```sh
bun run typecheck    # also fails if a label is missing in one language
bun run build
bun run test         # browser tests against the production build
```

The browser tests need Playwright's Chromium once per machine:

```sh
bun --bun playwright install --only-shell chromium
```

Use `bun run test`, not `bun test`: the browser tests use Playwright's runner. GitHub Actions runs
the same checks on every pull request.

## Where things are

- `src/app/`: pages. `src/proxy.ts` sends `/` to the visitor's language.
- `messages/`: interface labels, one file per language.
- `pdf/`: Typst template, its data and font. `pdf/build.ts` writes to `public/pdf/`, which is not
  committed.
- `tests/browser/`: browser tests.
- `material/cv.json`: the current CV content (`es` and `en` texts), reviewed. It is raw material,
  not a settled format.
