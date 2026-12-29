import localFont from "next/font/local";

// Only the characters of Western European languages, which is all the apps use.
export const typeface = localFont({
  src: "./fonts/atkinson-hyperlegible-next/latin.woff2",
  weight: "200 800",
  fallback: ["Verdana", "sans-serif"],
});
