import type { Metadata } from "next";
import { useTranslations, type Locale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { ReactNode } from "react";
import { pageMetadata } from "@/app/page-metadata";
import { ContactList } from "@/components/contact-list";
import { SiteBar } from "@/components/site-bar";
import { loadCv, type Cv } from "@/content/cv";
import { cvPdfName } from "@/content/cv-pdf";

type SectionName =
  | "experience"
  | "academicProjects"
  | "education"
  | "skills"
  | "languages"
  | "interests";

function Section({ name, children }: { name: SectionName; children: ReactNode }) {
  const t = useTranslations("Cv");
  return (
    <section aria-labelledby={name}>
      <h2 id={name}>{t(name)}</h2>
      {children}
    </section>
  );
}

function Entry({
  name,
  organization,
  entry,
}: {
  name: string;
  organization?: string;
  entry: Cv["jobs"][number] | Cv["academicProjects"][number];
}) {
  const t = useTranslations("Cv");

  return (
    <article id={entry.id}>
      <div className="entry-name">
        <h3>{name}</h3>
        {organization && <p>{organization}</p>}
        {entry.location && <p className="secondary">{entry.location}</p>}
      </div>
      {entry.roles.map((role) => (
        <Role key={role.period} title={role.title} period={role.period} />
      ))}
      {entry.achievements.length > 0 && (
        <ul className="achievements">
          {entry.achievements.map((achievement) => (
            <li key={achievement}>{achievement}</li>
          ))}
        </ul>
      )}
      {entry.technologies.length > 0 && (
        <p className="technologies secondary">
          {t("technologies", { list: entry.technologies.join(", ") })}
        </p>
      )}
    </article>
  );
}

function Role({ title, period }: { title: string; period: string }) {
  return (
    <div className="role">
      <p>{title}</p>
      <p className="period">{period}</p>
    </div>
  );
}

export async function generateMetadata({ params }: PageProps<"/[locale]/cv">): Promise<Metadata> {
  const locale = (await params).locale as Locale;
  const { person, headline, summary } = await loadCv(locale);

  return pageMetadata("cv", locale, {
    title: `${person.name} – ${headline}`,
    description: summary,
  });
}

export default async function CvPage({ params }: PageProps<"/[locale]/cv">) {
  const locale = (await params).locale as Locale;
  setRequestLocale(locale);
  const t = await getTranslations("Cv");
  const cv = await loadCv(locale);
  const { person } = cv;
  const sections: SectionName[] = [
    "experience",
    "academicProjects",
    "education",
    "skills",
    "languages",
    ...(cv.interests ? (["interests"] as const) : []),
  ];

  return (
    <>
      <SiteBar locale={locale} current="cv" />
      <main className="frame">
        <header className="opening">
          <h1>{person.name}</h1>
          <p className="headline">{cv.headline}</p>
          {cv.currentJob && <p className="secondary">{t("currentJob", cv.currentJob)}</p>}
          <p className="summary">{cv.summary}</p>
          <a className="button" href={`/pdf/${cvPdfName(locale)}`} download>
            {t("downloadPdf")}
          </a>
        </header>

        <div className="side">
          <div>
            <ContactList person={person} />
            <nav className="sections" aria-label={t("sections")}>
              <ul>
                {sections.map((name) => (
                  <li key={name}>
                    <a href={`#${name}`}>{t(name)}</a>
                  </li>
                ))}
              </ul>
            </nav>
          </div>
        </div>

        <div className="content">
          <Section name="experience">
            {cv.jobs.map((job) => (
              <Entry key={job.id} name={job.company} entry={job} />
            ))}
          </Section>

          <Section name="academicProjects">
            {cv.academicProjects.map((project) => (
              <Entry
                key={project.id}
                name={project.name}
                organization={project.organization}
                entry={project}
              />
            ))}
          </Section>

          <Section name="education">
            {cv.education.map((studies) => (
              <article key={studies.id} id={studies.id}>
                <h3>{studies.institution}</h3>
                <Role title={studies.degree} period={studies.period} />
              </article>
            ))}
          </Section>

          <Section name="skills">
            <dl className="skills">
              {cv.skills.map((group) => (
                <div key={group.id}>
                  <dt className="secondary">{group.name}</dt>
                  <dd>{group.items.join(", ")}</dd>
                </div>
              ))}
            </dl>
          </Section>

          <Section name="languages">
            <ul>
              {cv.languages.map((language) => (
                <li key={language.id}>{`${language.name}: ${language.level}`}</li>
              ))}
            </ul>
          </Section>

          {cv.interests && (
            <Section name="interests">
              <p className="prose">{cv.interests}</p>
            </Section>
          )}
        </div>
      </main>
    </>
  );
}
