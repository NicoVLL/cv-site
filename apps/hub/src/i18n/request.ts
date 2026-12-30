import { hasLocale } from "next-intl";
import { getRequestConfig } from "next-intl/server";
import { cookies } from "next/headers";
import { languageCookie, languages } from "./languages";
import { messages } from "./messages";

// The Hub's addresses do not say the language, unlike the Site's: nobody finds
// them in a search engine, and a link between Members opens in each one's own.
export default getRequestConfig(async () => {
  const chosen = (await cookies()).get(languageCookie)?.value;
  const locale = hasLocale(languages, chosen) ? chosen : "es";

  return {
    locale,
    messages: messages[locale],
    // By default next-intl logs the problem and shows the label's key instead.
    onError(error) {
      throw error;
    },
  };
});
