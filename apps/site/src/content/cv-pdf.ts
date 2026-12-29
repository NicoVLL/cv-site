import type { Language } from "./cv";

/** The CV PDF's file name, which visitors keep. It is served under `/pdf/`. */
export const cvPdfName = (language: Language) => `nicolas-lara-cv-${language}.pdf`;
