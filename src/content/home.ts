import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { Language } from "./cv";
import { parseHome } from "./problems";

/**
 * Turns the text of the Home's file into the Home resolved for one language, or
 * throws a `ContentError` that lists every problem in it.
 */
export function resolveHome(source: string, language: Language) {
  const { greeting, about, purpose } = parseHome(source);
  return { greeting: greeting[language], about: about[language], purpose: purpose[language] };
}

/** The Home written in `content/`, resolved for one language. */
export async function loadHome(language: Language) {
  return resolveHome(await readFile(join(process.cwd(), "content", "home.yaml"), "utf8"), language);
}
