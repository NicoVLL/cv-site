import type { Metadata } from "next";
import type { Locale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { hubAddress, pagePaths } from "@/addresses";
import { pageMetadata } from "@/app/page-metadata";
import { ContactList } from "@/components/contact-list";
import { SiteBar } from "@/components/site-bar";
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
      <SiteBar locale={locale} />
      <main className="frame">
        <header className="opening">
          <h1>{person.name}</h1>
          <p className="headline">{home.greeting}</p>
          <p className="summary">{home.about}</p>
          <a className="button" href={`/${locale}${pagePaths.cv}`}>
            {t("seeCv")}
          </a>
        </header>

        <div className="content">
          <section aria-labelledby="purpose">
            <h2 id="purpose">{t("purpose")}</h2>
            <p className="prose">{home.purpose}</p>
            <p className="aside">{t.rich("hub", { link: (name) => <a href={hubAddress}>{name}</a> })}</p>
          </section>
        </div>

        <div className="side">
          <div>
            <h2 id="contact">{t("contact")}</h2>
            <ContactList person={person} />
          </div>
        </div>
      </main>
    </>
  );
}
