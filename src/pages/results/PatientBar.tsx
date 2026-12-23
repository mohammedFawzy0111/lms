import { useT } from "../../i18n/useT";
import { calcAge, genderLabel } from "../patients/age";
import type { RequestResultsView } from "./types";

export function PatientBar({ data }: { data: RequestResultsView }) {
	const t = useT();
	const hasAge = data.patient_dob || data.patient_age != null;
	return (
		<div className="results-patient-bar">
			<span>
				{t("requests.col.patient")}:{" "}
				<strong dir="auto">{data.patient_name}</strong>
			</span>
			{data.patient_gender && (
				<span>
					{t("common.gender")}:{" "}
					<strong>{genderLabel(data.patient_gender, t)}</strong>
				</span>
			)}
			{hasAge && (
				<span>
					{t("common.age")}:{" "}
					<strong>
						{calcAge({
							date_of_birth: data.patient_dob,
							age_override: data.patient_age,
						})}
					</strong>
				</span>
			)}
		</div>
	);
}
