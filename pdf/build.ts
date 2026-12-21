import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { NodeCompiler, type NodeError } from "@myriaddreamin/typst-ts-node-compiler";

const outputDir = join(import.meta.dir, "..", "public", "pdf");

const compiler = NodeCompiler.create({
  workspace: import.meta.dir,
  fontArgs: [{ fontPaths: [join(import.meta.dir, "fonts")] }],
});

function describe(problems: NodeError | null): string {
  return (problems?.shortDiagnostics ?? [])
    .map(({ path, message }) => `  ${path}: ${message}`)
    .join("\n");
}

// Typst reports an unknown font as a warning and carries on with another one.
// Typst is pinned, so new warnings only appear when the template or Typst changes.
function rejectWarnings(name: string, warnings: NodeError | null) {
  if (warnings) throw new Error(`${name}.typ compiles with warnings:\n${describe(warnings)}`);
}

async function buildPdf(name: string) {
  const compiled = compiler.compile({ mainFilePath: join(import.meta.dir, `${name}.typ`) });
  const document = compiled.result;
  if (!document) {
    throw new Error(`${name}.typ does not compile:\n${describe(compiled.takeError())}`);
  }
  if (document.numOfPages !== 1) {
    throw new Error(`${name}.pdf must have exactly one page, but has ${document.numOfPages}`);
  }

  rejectWarnings(name, compiled.takeWarnings());

  await mkdir(outputDir, { recursive: true });
  await Bun.write(join(outputDir, `${name}.pdf`), compiler.pdf(document));
  console.log(`Generated public/pdf/${name}.pdf`);
}

await buildPdf("test");
