import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { Locale } from "next-intl";
import { getTranslations } from "next-intl/server";
import { ImageResponse } from "next/og";
import { loadCv } from "@/content/cv";
import { routing } from "@/i18n/routing";

// The image shown when a link to the page is shared: the opening statement on a
// plain background. Generated at build time, like the pages.
export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

// Copies of the typeface in a kind of file that ImageResponse reads. The CV PDF uses them too.
const loadFont = (weight: 400 | 700) =>
  readFile(
    join(process.cwd(), "src/fonts/atkinson-hyperlegible-next", `latin-${weight}.ttf`),
  ).then((data) => ({ name: "Atkinson Hyperlegible Next", data, weight }));

export async function GET(_: Request, { params }: RouteContext<"/[locale]/preview.png">) {
  const locale = (await params).locale as Locale;
  const t = await getTranslations({ locale, namespace: "Cv" });
  const cv = await loadCv(locale);

  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        padding: 72,
        background: "#ffffff",
        color: "#565d6d",
        fontSize: 68,
        lineHeight: 1.18,
        letterSpacing: "-0.015em",
      }}
    >
      <div style={{ color: "#15181f", fontWeight: 700 }}>{cv.person.name}</div>
      <div>{cv.headline}</div>
      {cv.currentJob && (
        <div style={{ marginTop: "auto", color: "#1b3fd0" }}>{t("currentJob", cv.currentJob)}</div>
      )}
    </div>,
    { width: 1200, height: 630, fonts: await Promise.all([loadFont(400), loadFont(700)]) },
  );
}
