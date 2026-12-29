import type { Metadata } from "next";
import type { Locale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { pagePaths } from "@/addresses";
import { pageMetadata } from "@/app/page-metadata";
import { ContactList } from "@/components/contact-list";
import { LanguageSwitcher } from "@/components/language-switcher";
import { loadCv } from "@/content/cv";
import { loadHome } from "@/content/home";

export async function generateMetadata({ params }: PageProps<"/[locale]">): Promise<Metadata> {
  const locale = (await params).locale as Locale;
  const [{ person }, { greeting, about }] = await Promise.all([loadCv(locale), loadHome(locale)]);

  return pageMetadata("home", locale, {
    title: person.name,
    description: `${greeting} ${about}`,
  });
}

export default async function HomePage({ params }: PageProps<"/[locale]">) {
  const locale = (await params).locale as Locale;
  setRequestLocale(locale);
  const t = await getTranslations("Home");
  const [{ person }, home] = await Promise.all([loadCv(locale), loadHome(locale)]);

  return (
    <>
      <LanguageSwitcher locale={locale} />
      <main>
        <header className="opening">
          <div className="statement">
            <h1>{person.name}</h1>
            <p>{home.greeting}</p>
          </div>
          <div className="beside-margin">
            <p className="summary">{home.about}</p>
            <a className="button" href={`/${locale}${pagePaths.cv}`}>
              {t("seeCv")}
            </a>
          </div>
        </header>

        <section aria-labelledby="purpose">
          <h2 id="purpose">{t("purpose")}</h2>
          <p className="prose">{home.purpose}</p>
        </section>

        <section aria-labelledby="contact">
          <h2 id="contact">{t("contact")}</h2>
          <ContactList person={person} />
        </section>
      </main>
    </>
  );
}
