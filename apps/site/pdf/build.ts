import { rm } from "node:fs/promises";
import { join } from "node:path";
import { NodeCompiler, type NodeError } from "@myriaddreamin/typst-ts-node-compiler";
import { loadCv, type Language } from "../src/content/cv";
import { cvPdfName } from "../src/content/cv-pdf";
import { messages } from "../src/i18n/messages";
import { routing } from "../src/i18n/routing";

const outputDir = join(import.meta.dir, "..", "public", "pdf");

const compiler = NodeCompiler.create({
  workspace: import.meta.dir,
  fontArgs: [{ fontPaths: [join(import.meta.dir, "../../../packages/design/fonts")] }],
});

function describe(problems: NodeError | null): string {
  return (problems?.shortDiagnostics ?? [])
    .map(({ path, message }) => `  ${path}: ${message}`)
    .join("\n");
}

// Typst reports an unknown font as a warning and carries on with another one.
// Typst is pinned, so new warnings only appear when the template or Typst changes.
function rejectWarnings(name: string, warnings: NodeError | null) {
  if (warnings) throw new Error(`${name} compiles with warnings:\n${describe(warnings)}`);
}

async function buildCvPdf(language: Language) {
  const name = cvPdfName(language);
  const compiled = compiler.compile({
    mainFilePath: join(import.meta.dir, "cv.typ"),
    inputs: {
      language,
      cv: JSON.stringify(await loadCv(language)),
      labels: JSON.stringify(messages[language].Cv),
    },
  });
  const document = compiled.result;
  if (!document) {
    throw new Error(`${name} does not compile:\n${describe(compiled.takeError())}`);
  }
  if (document.numOfPages !== 1) {
    throw new Error(
      `${name} must have exactly one page, but has ${document.numOfPages}. ` +
        "In content/cv.yaml, remove the interests first, then Achievements of the oldest jobs.",
    );
  }
  rejectWarnings(name, compiled.takeWarnings());

  await Bun.write(join(outputDir, name), compiler.pdf(document));
  console.log(`Generated public/pdf/${name}`);
}

try {
  // Starts clean, so a PDF that is no longer generated is not published either.
  await rm(outputDir, { recursive: true, force: true });
  for (const language of routing.locales) await buildCvPdf(language);
} catch (error) {
  // These are mistakes to fix in the content or the template: a stack trace only hides them.
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}
