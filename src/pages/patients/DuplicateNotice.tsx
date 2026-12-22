import { useT, useTp } from "../../i18n/useT";
import type { DuplicateWarning } from "./types";

interface Props {
	matches: DuplicateWarning[];
	onCancel: () => void;
	onContinue: () => void;
}

export function DuplicateNotice({ matches, onCancel, onContinue }: Props) {
	const tp = useTp();
	const t = useT();
	return (
		<div className="dupe-warning">
			<strong>{tp("patients.dupe.found", matches.length)}</strong>
			<p className="dupe-warning__hint">{t("patients.dupe.hint")}</p>
			<ul>
				{matches.map((d) => (
					<li key={d.patient_id}>
						<span dir="auto">{d.full_name}</span> ({d.patient_no}) —{" "}
						{t("patients.dupe.matchedOn")}{" "}
						{d.matched_on === "phone"
							? t("patients.dupe.phone")
							: t("patients.dupe.nameDob")}
					</li>
				))}
			</ul>
			<div className="dupe-warning__actions">
				<button className="action-btn" onClick={onCancel}>
					{t("common.cancel")}
				</button>
				<button className="save-btn" onClick={onContinue}>
					{t("common.continueAnyway")}
				</button>
			</div>
		</div>
	);
}
