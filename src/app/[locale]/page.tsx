import { useTranslations, type Locale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { ReactNode } from "react";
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
      <h3>{name}</h3>
      {organization && <p>{organization}</p>}
      {entry.roles.map((role) => (
        <p key={role.period}>
          {role.title}
          <br />
          {role.period}
        </p>
      ))}
      {entry.location && <p>{entry.location}</p>}
      {entry.achievements.length > 0 && (
        <ul>
          {entry.achievements.map((achievement) => (
            <li key={achievement}>{achievement}</li>
          ))}
        </ul>
      )}
      {entry.technologies.length > 0 && (
        <p>{t("technologies", { list: entry.technologies.join(", ") })}</p>
      )}
    </article>
  );
}

export default async function CvPage({ params }: PageProps<"/[locale]">) {
  const locale = (await params).locale as Locale;
  setRequestLocale(locale);
  const t = await getTranslations("Cv");
  const cv = await loadCv(locale);
  const { person } = cv;

  return (
    <main>
      <header>
        <h1>{person.name}</h1>
        <p>{cv.headline}</p>
        <p>{person.location}</p>
        <ul>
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
        <p>
          <a href={`/pdf/${cvPdfName(locale)}`} download>
            {t("downloadPdf")}
          </a>
        </p>
      </header>

      <p>{cv.summary}</p>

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
            <p>{studies.degree}</p>
            <p>{studies.period}</p>
          </article>
        ))}
      </Section>

      <Section name="skills">
        <dl>
          {cv.skills.map((group) => (
            <div key={group.id}>
              <dt>{group.name}</dt>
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
          <p>{cv.interests}</p>
        </Section>
      )}
    </main>
  );
}
