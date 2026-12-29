import type { Metadata } from "next";
import { useTranslations, type Locale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { ReactNode } from "react";
import { languageAlternates, pageAddress, previewImageAddress } from "@/addresses";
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
  const classNames = ["row"];
  if (entry.roles.length > 1) classNames.push("several-roles");
  if (entry.roles.some((role) => role.current)) classNames.push("current");

  return (
    <article id={entry.id} className={classNames.join(" ")}>
      <h3>{name}</h3>
      {organization && <p>{organization}</p>}
      {entry.roles.map((role) => (
        <div key={role.period} className="role">
          <p>{role.title}</p>
          <p className="margin">{role.period}</p>
        </div>
      ))}
      {entry.location && <p className="secondary">{entry.location}</p>}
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

export async function generateMetadata({ params }: PageProps<"/[locale]">): Promise<Metadata> {
  const locale = (await params).locale as Locale;
  const { person, headline, summary } = await loadCv(locale);
  const title = `${person.name} – ${headline}`;

  return {
    title,
    description: summary,
    alternates: { canonical: pageAddress(locale), languages: languageAlternates },
    openGraph: {
      type: "website",
      url: pageAddress(locale),
      title,
      description: summary,
      locale: { es: "es_CL", en: "en_US" }[locale],
      images: { url: previewImageAddress(locale), width: 1200, height: 630, alt: title },
    },
    twitter: { card: "summary_large_image" },
  };
}

export default async function CvPage({ params }: PageProps<"/[locale]">) {
  const locale = (await params).locale as Locale;
  setRequestLocale(locale);
  const t = await getTranslations("Cv");
  const cv = await loadCv(locale);
  const { person } = cv;

  return (
    <main>
      <header className="opening">
        <div className="statement">
          <h1>{person.name}</h1>
          <p>{cv.headline}</p>
          {cv.currentJob && <p className="now">{t("currentJob", cv.currentJob)}</p>}
        </div>
        <ul className="contact">
          <li>{person.location}</li>
          <li>
            <a href={`mailto:${person.email}`}>{person.email}</a>
          </li>
          <li>
            <a href={`tel:${person.phone.replaceAll(" ", "")}`}>{person.phone}</a>
          </li>
          {person.links.map(({ label, url }) => (
            <li key={url}>
              <a href={url}>{label}</a>
            </li>
          ))}
        </ul>
      </header>

      <div className="introduction row">
        <p className="margin">
          <a className="pdf" href={`/pdf/${cvPdfName(locale)}`} download>
            {t("downloadPdf")}
          </a>
        </p>
        <p>{cv.summary}</p>
      </div>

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
          <article key={studies.id} id={studies.id} className="row">
            <h3>{studies.institution}</h3>
            <p>{studies.degree}</p>
            <p className="margin">{studies.period}</p>
          </article>
        ))}
      </Section>

      <Section name="skills">
        <dl>
          {cv.skills.map((group) => (
            <div key={group.id} className="row">
              <dt className="margin">{group.name}</dt>
              <dd>{group.items.join(", ")}</dd>
            </div>
          ))}
        </dl>
      </Section>

      <Section name="languages">
        <div className="row">
          <ul>
            {cv.languages.map((language) => (
              <li key={language.id}>{`${language.name}: ${language.level}`}</li>
            ))}
          </ul>
        </div>
      </Section>

      {cv.interests && (
        <Section name="interests">
          <div className="row">
            <p>{cv.interests}</p>
          </div>
        </Section>
      )}
    </main>
  );
}
