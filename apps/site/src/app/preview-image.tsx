import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";

// Copies of the typeface in a kind of file that ImageResponse reads. The CV PDF uses them too.
const loadFont = (weight: 400 | 700) =>
  readFile(
    join(process.cwd(), "../../packages/design/fonts/atkinson-hyperlegible-next", `latin-${weight}.ttf`),
  ).then((data) => ({ name: "Atkinson Hyperlegible Next", data, weight }));

/** The image shown when a link is shared: the page's opening statement on a plain background. */
export async function previewImage({
  name,
  statement,
  note,
}: {
  name: string;
  statement: string;
  note?: string;
}) {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        padding: 72,
        background: "#ffffff",
        color: "#5b636d",
        fontSize: 68,
        lineHeight: 1.18,
        letterSpacing: "-0.015em",
      }}
    >
      <div style={{ color: "#1f2328", fontWeight: 700 }}>{name}</div>
      <div>{statement}</div>
      {note && <div style={{ marginTop: "auto", color: "#28639f" }}>{note}</div>}
    </div>,
    { width: 1200, height: 630, fonts: await Promise.all([loadFont(400), loadFont(700)]) },
  );
}
