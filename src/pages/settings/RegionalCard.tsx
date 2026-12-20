import { Globe } from "lucide-react";
import { Card } from "../../components/ui/Card";
import { Field } from "../../components/ui/Field";
import { CURRENCIES, DATE_FORMATS } from "./constants";
import type { SettingsForm } from "./types";
import { useT } from "../../i18n/useT";

interface Props {
  form: SettingsForm;
  onChange: <K extends keyof SettingsForm>(
    key: K,
    value: SettingsForm[K],
  ) => void;
}

export function RegionalCard({ form, onChange }: Props) {
  const t = useT();

  return (
    <Card title={t("settings.regional.title")} icon={<Globe size={14} />}>
      <div className="form-grid">
        <Field label={t("settings.regional.language")}>
          <select
            className="field__input"
            value={form.language}
            onChange={(e) => onChange("language", e.target.value)}
          >
            <option value="en">English</option>
            <option value="ar">العربية</option>
          </select>
        </Field>
        <Field label={t("settings.regional.currency")}>
          <select
            className="field__input"
            value={form.currency}
            onChange={(e) => onChange("currency", e.target.value)}
          >
            {CURRENCIES.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>
        </Field>
        <Field label={t("settings.regional.dateFormat")}>
          <select
            className="field__input"
            value={form.date_format}
            onChange={(e) => onChange("date_format", e.target.value)}
          >
            {DATE_FORMATS.map((f) => (
              <option key={f} value={f}>
                {f}
              </option>
            ))}
          </select>
        </Field>
      </div>
    </Card>
  );
}
