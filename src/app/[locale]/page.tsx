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
      <div>{children}</div>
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
        <Role key={role.period} {...role} />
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

function Role({ title, period, current }: { title: string; period: string; current?: boolean }) {
  return (
    <div className="role">
      <p>{title}</p>
      <p className={current ? "current" : "period"}>{period}</p>
    </div>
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
        <div>
          <p className="summary">{cv.summary}</p>
          <a className="download" href={`/pdf/${cvPdfName(locale)}`} download>
            {t("downloadPdf")}
          </a>
        </div>
      </header>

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
          <p className="interests">{cv.interests}</p>
        </Section>
      )}
    </main>
  );
}
