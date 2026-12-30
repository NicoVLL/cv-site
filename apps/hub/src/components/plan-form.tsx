"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";
import { useActionState, useState } from "react";
import type { PlanFormState } from "@/app/plans/actions";
import { firstDayAllowed, lastDayAllowed } from "@/calendar";
import type { Person } from "@/plans";

interface Props {
  save: (state: PlanFormState, form: FormData) => Promise<PlanFormState>;
  initial: PlanFormState["values"];
  back: string;
  /** Who a new Plan can be shared with. Afterwards, that is decided in the Plan itself. */
  people?: Person[];
}

export function PlanForm({ save, initial, back, people }: Props) {
  const t = useTranslations("Plan");
  const [{ values, sharedWith, problem }, submit, isSaving] = useActionState(save, { values: initial });
  const [firstDay, setFirstDay] = useState(initial.firstDay);

  return (
    <form action={submit}>
      <div className="dialog-body">
        {problem && (
          <p role="alert" className="notice">
            {t(`problems.${problem}`)}
          </p>
        )}
        <label className="field">
          {t("title")}
          <input name="title" required maxLength={120} autoComplete="off" autoFocus defaultValue={values.title} />
        </label>
        <div className="when">
          <label className="field">
            {t("firstDay")}
            <input
              type="date"
              name="firstDay"
              required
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
        <label className="field">
          {t("place")}
          <input name="place" maxLength={200} autoComplete="off" defaultValue={values.place} />
        </label>
        <label className="field">
          {t("map")}
          <input
            type="url"
            name="mapUrl"
            maxLength={2000}
            pattern="[Hh][Tt][Tt][Pp][Ss]?://.+"
            title={t("problems.map")}
            autoComplete="off"
            defaultValue={values.mapUrl}
          />
        </label>
        <label className="field">
          {t("notes")}
          <textarea name="notes" rows={3} maxLength={5000} defaultValue={values.notes} />
        </label>
        {people && (
          <fieldset className="sharing">
            <legend>{t("share")}</legend>
            <p>{t("startsPrivate")}</p>
            {people.map(({ id, name }) => (
              <label key={id} className="check">
                <input
                  type="checkbox"
                  name="sharedWith"
                  value={id}
                  defaultChecked={sharedWith?.includes(id)}
                />
                {name}
              </label>
            ))}
          </fieldset>
        )}
        <p className="secondary small">{t("databaseOwner")}</p>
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
