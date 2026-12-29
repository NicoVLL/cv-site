import type { Cv } from "@/content/cv";

export function ContactList({ person }: { person: Cv["person"] }) {
  return (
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
  );
}
