import { useState } from "react";
import { DetailField } from "../../components/ui/DetailField";
import { Modal } from "../../components/ui/Modal";
import { dateOnly } from "../../lib/format";
import { calcAge, genderLabel } from "./age";
import type { Patient } from "./types";
import { VisitHistory } from "./VisitHistory";
import { useT } from "../../i18n/useT";

type Tab = "info" | "visits";

export function PatientDetailModal({
	patient,
	onClose,
}: {
	patient: Patient;
	onClose: () => void;
}) {
	const t = useT();
	const [tab, setTab] = useState<Tab>("info");

	return (
		<Modal
			size="wide"
			onClose={onClose}
			title={
				<>
					{<span dir="auto">{patient.full_name}</span>}{" "}
					<span className="cell-id">· {patient.patient_no}</span>
				</>
			}
			footer={
				<button className="action-btn" onClick={onClose}>
					{t("common.close")}
				</button>
			}
		>
			<div className="detail-tabs">
				{(["info", "visits"] as const).map((k) => (
					<button
						key={k}
						className={`detail-tab ${tab === k ? "detail-tab--active" : ""}`}
						onClick={() => setTab(k)}
					>
						{k === "info" ? t("patients.tab.info") : t("patients.tab.visits")}
					</button>
				))}
			</div>

			{tab === "info" ? (
				<div className="detail-grid">
					<DetailField label={t("common.age")} value={calcAge(patient)} />
					<DetailField
						label={t("common.gender")}
						value={genderLabel(patient.gender, t)}
						capitalize
					/>
					<DetailField
						label={t("common.phone")}
						value={patient.phone ?? "—"}
						dir="ltr"
					/>
					<DetailField
						label={t("common.email")}
						value={patient.email ?? "—"}
						dir="ltr"
					/>
					<DetailField
						label={t("patients.form.physician")}
						value={patient.referring_physician ?? "—"}
					/>
					<DetailField
						label={t("common.registered")}
						value={dateOnly(patient.created_at)}
					/>
					<DetailField
						label={t("common.address")}
						value={patient.address ?? "—"}
						full
					/>
					<DetailField
						label={t("common.notes")}
						value={patient.notes ?? "—"}
						full
					/>
				</div>
			) : (
				<VisitHistory patient={patient} />
			)}
		</Modal>
	);
}
