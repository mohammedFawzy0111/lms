import { Building2 } from "lucide-react";
import { Card } from "../../components/ui/Card";
import { Field } from "../../components/ui/Field";
import type { SettingsForm } from "./types";
import { useT } from "../../i18n/useT";

interface Props {
	form: SettingsForm;
	onChange: <K extends keyof SettingsForm>(
		key: K,
		value: SettingsForm[K],
	) => void;
}

export function LabInfoCard({ form, onChange }: Props) {
	const t = useT();
	return (
		<Card title={t("settings.info.title")} icon={<Building2 size={14} />}>
			<div className="form-grid">
				<Field label={t("settings.info.labName")} span={2}>
					<input
						className="field__input"
						value={form.lab_name}
						placeholder={t("settings.info.labNamePlaceholder")}
						onChange={(e) => onChange("lab_name", e.target.value)}
						dir="auto"
					/>
				</Field>
				<Field label={t("settings.info.address")} span={2}>
					<input
						className="field__input"
						value={form.lab_address}
						placeholder={t("settings.info.addressPlaceholder")}
						onChange={(e) => onChange("lab_address", e.target.value)}
						dir="auto"
					/>
				</Field>
				<Field label={t("settings.info.phone")}>
					<input
						className="field__input"
						value={form.lab_phone}
						placeholder="+1 555 000 0000"
						onChange={(e) => onChange("lab_phone", e.target.value)}
						dir="ltr"
					/>
				</Field>
				<Field label={t("settings.info.email")}>
					<input
						className="field__input"
						type="email"
						value={form.lab_email}
						placeholder="lab@example.com"
						onChange={(e) => onChange("lab_email", e.target.value)}
						dir="ltr"
					/>
				</Field>
			</div>
		</Card>
	);
}
