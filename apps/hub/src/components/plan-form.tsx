"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";
import { useActionState, useState } from "react";
import { firstDayAllowed, lastDayAllowed } from "@/calendar";
import type { Person } from "@/plans";
import { textLimits, type Written } from "@/written-plan";

interface Props {
  /** What is written: a Plan, an Idea, which has no date, or only the date that turns an Idea into a Plan. */
  kind: "plan" | "idea" | "date";
  save: (state: Written, form: FormData) => Promise<Written>;
  initial: Written;
  back: string;
  /** Who a new Plan or Idea can be shared with. Afterwards, that is decided in itself. */
  people?: Person[];
}

export function PlanForm({ kind, save, initial, back, people }: Props) {
  const t = useTranslations("Plan");
  const [{ values, sharedWith, problem }, submit, isSaving] = useActionState(save, initial);
  const [firstDay, setFirstDay] = useState(initial.values.firstDay);

  return (
    <form action={submit}>
      <div className="dialog-body">
        {problem && (
          <p role="alert" className="notice">
            {t(`problems.${problem}`)}
          </p>
        )}
        {kind === "date" ? (
          <h2>{initial.values.title}</h2>
        ) : (
          <label className="field">
            {t("title")}
            <input
              name="title"
              required
              maxLength={textLimits.title}
              autoComplete="off"
              autoFocus
              defaultValue={values.title}
            />
          </label>
        )}
        {kind !== "idea" && (
          <div className="when">
            <label className="field">
              {t("firstDay")}
              <input
                type="date"
                name="firstDay"
                required
                autoFocus={kind === "date"}
                min={firstDayAllowed}
                max={lastDayAllowed}
                defaultValue={values.firstDay}
                onChange={(event) => setFirstDay(event.target.value)}
              />
            </label>
            <label className="field">
              {t("lastDay")}
              <input
                type="date"
                name="lastDay"
                min={firstDay || firstDayAllowed}
                max={lastDayAllowed}
                defaultValue={values.lastDay}
              />
            </label>
            <label className="field">
              {t("time")}
              <input type="time" name="time" defaultValue={values.time} />
            </label>
          </div>
        )}
        {kind !== "date" && (
          <>
            <label className="field">
              {t("place")}
              <input name="place" maxLength={textLimits.place} autoComplete="off" defaultValue={values.place} />
            </label>
            <label className="field">
              {t("map")}
              <input
                type="url"
                name="mapUrl"
                maxLength={textLimits.mapUrl}
                pattern="[Hh][Tt][Tt][Pp][Ss]?://.+"
                title={t("problems.map")}
                autoComplete="off"
                defaultValue={values.mapUrl}
              />
            </label>
            <label className="field">
              {t("notes")}
              <textarea name="notes" rows={3} maxLength={textLimits.notes} defaultValue={values.notes} />
            </label>
          </>
        )}
        {people && (
          <fieldset className="sharing">
            <legend>{t("share")}</legend>
            <p>{t("startsPrivate", { kind })}</p>
            {people.map(({ id, name }) => (
              <label key={id} className="check">
                <input
                  type="checkbox"
                  name="sharedWith"
                  value={id}
                  defaultChecked={sharedWith.includes(id)}
                />
                {name}
              </label>
            ))}
          </fieldset>
        )}
        {kind !== "date" && <p className="secondary small">{t("databaseOwner")}</p>}
      </div>
      <footer>
        <Link className="quiet-button" href={back} scroll={false}>
          {t("cancel")}
        </Link>
        <button className="button" disabled={isSaving}>
          {t("save")}
        </button>
      </footer>
    </form>
  );
}
