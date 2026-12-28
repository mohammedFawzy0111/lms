import { Field } from "../../components/ui/Field";
import { useT } from "../../i18n/useT";
import type { NewPatientForm } from "./types";

interface Props {
	value: NewPatientForm;
	onChange: (patch: Partial<NewPatientForm>) => void;
}

/** Minimal registration fields shown when creating a request for a new patient. */
export function NewPatientFields({ value, onChange }: Props) {
	const t = useT();
	return (
		<div className="modal-grid modal-grid--3">
			<Field label={t("patients.form.fullName")} span={2}>
				<input
					className="field__input"
					value={value.full_name}
					dir="auto"
					onChange={(e) => onChange({ full_name: e.target.value })}
					placeholder={t("patients.ph.name")}
				/>
			</Field>
			<Field label={t("common.gender")}>
				<select
					className="field__input"
					value={value.gender}
					onChange={(e) => onChange({ gender: e.target.value })}
				>
					<option value="">—</option>
					<option value="male">{t("gender.male")}</option>
					<option value="female">{t("gender.female")}</option>
				</select>
			</Field>
			<Field label={t("patients.form.dob")}>
				<input
					className="field__input"
					type="date"
					value={value.date_of_birth}
					onChange={(e) => onChange({ date_of_birth: e.target.value })}
					dir="ltr"
				/>
			</Field>
			<Field
				label={`${t("common.age")} ${value.date_of_birth ? t("patients.form.ageAuto") : t("patients.form.ageUnknown")}`}
			>
				<input
					className="field__input"
					type="number"
					disabled={!!value.date_of_birth}
					value={value.age_override ?? ""}
					onChange={(e) =>
						onChange({
							age_override:
								e.target.value === "" ? null : parseInt(e.target.value, 10),
						})
					}
				/>
			</Field>
			<Field label={t("common.phone")}>
				<input
					className="field__input"
					value={value.phone}
					onChange={(e) => onChange({ phone: e.target.value })}
					dir="ltr"
				/>
			</Field>
		</div>
	);
}
