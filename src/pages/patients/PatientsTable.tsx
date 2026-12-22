import { DataTable } from "../../components/ui/CustomTable";
import { useT } from "../../i18n/useT";
import { dateOnly } from "../../lib/format";
import { useCan } from "../../lib/permissions";
import { calcAge } from "./age";
import type { Patient } from "./types";

interface Props {
	rows: Patient[];
	loading: boolean;
	onView: (p: Patient) => void;
	onEdit: (p: Patient) => void;
	onDelete: (p: Patient) => void;
}

export function PatientsTable({
	rows,
	loading,
	onView,
	onEdit,
	onDelete,
}: Props) {
	const t = useT();
	const can = useCan();
	const genderLabel = (g: string) =>
		g === "male" || g === "female" ? t(`gender.${g}`) : g;

	return (
		<DataTable
			rows={rows}
			loadingState={loading}
			getRowKey={(p) => p.id}
			emptyState={t("patients.empty")}
			columns={[
				{
					key: "patient_no",
					header: t("patients.col.id"),
					cell: (p) => (
						<span className="font-mono cell-muted">{p.patient_no}</span>
					),
				},
				{
					key: "full_name",
					header: t("patients.col.name"),
					cell: (p) => (
						<div className="user-cell">
							<div className="user-avatar">
								{p.full_name.charAt(0).toUpperCase()}
							</div>
							<span dir="auto">{p.full_name}</span>
						</div>
					),
				},
				{
					key: "age_gender",
					header: t("patients.col.ageGender"),
					cell: (p) => (
						<span className="cell-muted nowrap">
							{calcAge(p)}
							{p.gender && (
								<span className="capitalize"> · {genderLabel(p.gender)}</span>
							)}
						</span>
					),
				},
				{
					key: "phone",
					header: t("common.phone"),
					className: "col-hide-sm",
					cell: (p) => (
						<span className="cell-muted nowrap" dir="ltr">
							{p.phone || "—"}
						</span>
					),
				},
				{
					key: "referring_physician",
					header: t("patients.col.physician"),
					className: "col-hide-sm",
					cell: (p) => (
						<span className="cell-muted">{p.referring_physician || "—"}</span>
					),
				},
				{
					key: "created_at",
					header: t("common.registered"),
					className: "col-hide-sm",
					cell: (p) => (
						<span className="cell-muted nowrap">{dateOnly(p.created_at)}</span>
					),
				},
				{
					key: "actions",
					header: t("common.actions"),
					cell: (p) => (
						<div className="row-actions">
							<button className="action-btn" onClick={() => onView(p)}>
								{t("common.view")}
							</button>
							{can("patient.write") ? (
								<button className="action-btn" onClick={() => onEdit(p)}>
									{t("common.edit")}
								</button>
							) : undefined}
							{can("patient.delete") ? (
								<button className="action-btn" onClick={() => onDelete(p)}>
									{t("common.delete")}
								</button>
							) : undefined}
						</div>
					),
				},
			]}
		/>
	);
}
