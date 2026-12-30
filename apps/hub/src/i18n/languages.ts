export const languages = ["es", "en"] as const;
export type Language = (typeof languages)[number];

export const languageCookie = "language";
