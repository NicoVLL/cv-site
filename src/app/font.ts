import localFont from "next/font/local";

// Only the characters of Western European languages, which is all the Site uses.
export const siteFont = localFont({
  src: "../fonts/atkinson-hyperlegible-next/latin.woff2",
  weight: "200 800",
  fallback: ["Verdana", "sans-serif"],
});
