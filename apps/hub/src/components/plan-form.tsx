"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";
import { useActionState, useState } from "react";
import type { PlanFormState } from "@/app/plans/actions";
import { firstDayAllowed, lastDayAllowed } from "@/calendar";

interface Props {
  save: (state: PlanFormState, form: FormData) => Promise<PlanFormState>;
  initial: PlanFormState["values"];
  back: string;
}

export function PlanForm({ save, initial, back }: Props) {
  const t = useTranslations("Plan");
  const [{ values, problem }, submit, isSaving] = useActionState(save, { values: initial });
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
