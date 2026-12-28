import { DataTable } from "../../components/ui/CustomTable";
import { StatusBadge } from "../../components/ui/StatusBadge";
import { useT, useTp } from "../../i18n/useT";
import { dateOnly } from "../../lib/format";
import { STATUS_KEY, STATUS_TONES } from "./constants";
import type { LabRequest } from "./types";

interface Props {
	rows: LabRequest[];
	loading: boolean;
	selectedIds: Set<string>;
	onToggle: (id: string) => void;
	onToggleAll: (checked: boolean) => void;
	onView: (id: string) => void;
	onResults: (id: string) => void;
	onPrint: (id: string) => void;
}

export function RequestsTable({
	rows,
	loading,
	selectedIds,
	onToggle,
	onToggleAll,
	onView,
	onResults,
	onPrint,
}: Props) {
	const t = useT();
	const tp = useTp();
	return (
		<DataTable
			rows={rows}
			loadingState={loading}
			getRowKey={(r) => r.id}
			rowClassName={(r) =>
				selectedIds.has(r.id) ? "row--selected" : undefined
			}
			emptyState={t("requests.empty")}
			columns={[
				{
					key: "select",
					className: "col-check",
					header: (
						<input
							type="checkbox"
							checked={selectedIds.size > 0 && selectedIds.size === rows.length}
							onChange={(e) => onToggleAll(e.target.checked)}
						/>
					),
					cell: (r) => (
						<input
							type="checkbox"
							checked={selectedIds.has(r.id)}
							onChange={() => onToggle(r.id)}
						/>
					),
				},
				{
					key: "request_no",
					header: t("requests.col.no"),
					cell: (r) => (
						<span className="font-mono nowrap" dir="ltr">
							{r.request_no}
						</span>
					),
				},
				{
					key: "patient_name",
					header: t("requests.col.patient"),
					cell: (r) => (
						<div className="user-cell">
							<div className="user-avatar">
								{r.patient_name.charAt(0).toUpperCase()}
							</div>
							<div className="cell-stack">
								<span dir="auto">{r.patient_name}</span>
								<span className="cell-id">{r.patient_no}</span>
							</div>
						</div>
					),
				},
				{
					key: "item_count",
					header: t("requests.col.tests"),
					cell: (r) => (
						<span className="badge-count">
							{tp("requests.testCount", r.item_count)}
						</span>
					),
				},
				{
					key: "priority",
					header: t("common.priority"),
					cell: (r) =>
						r.priority === "urgent" ? (
							<StatusBadge tone="danger">{t("common.urgent")}</StatusBadge>
						) : (
							<span className="cell-muted">{t("common.normal")}</span>
						),
				},
				{
					key: "status",
					header: t("common.status"),
					cell: (r) => (
						<StatusBadge tone={STATUS_TONES[r.status] ?? "default"}>
							{STATUS_KEY[r.status] ? t(STATUS_KEY[r.status]) : r.status}
						</StatusBadge>
					),
				},
				{
					key: "request_date",
					header: t("requests.col.requested"),
					className: "col-hide-sm",
					cell: (r) => (
						<span className="cell-muted nowrap">
							{dateOnly(r.request_date)}
						</span>
					),
				},
				{
					key: "actions",
					header: t("common.actions"),
					cell: (r) => (
						<div className="row-actions">
							<button className="action-btn" onClick={() => onView(r.id)}>
								{t("common.view")}
							</button>
							<button className="action-btn" onClick={() => onResults(r.id)}>
								{t("common.results")}
							</button>
							<button className="action-btn" onClick={() => onPrint(r.id)}>
								{t("common.print")}
							</button>
						</div>
					),
				},
			]}
		/>
	);
}
