import { DataTable } from "../../components/ui/CustomTable";
import { StatusBadge } from "../../components/ui/StatusBadge";
import { useT } from "../../i18n/useT";
import { money } from "../../lib/format";
import { STATUS_KEY, STATUS_TONES } from "./constants";
import type { Invoice } from "./types";

interface Props {
	rows: Invoice[];
	loading: boolean;
	onView: (id: string) => void;
}

export function InvoicesTable({ rows, loading, onView }: Props) {
	const t = useT();
	return (
		<DataTable
			rows={rows}
			loadingState={loading}
			getRowKey={(inv) => inv.id}
			emptyState={t("billing.empty")}
			columns={[
				{
					key: "invoice_no",
					header: t("billing.col.no"),
					cell: (inv) => <span className="font-mono">{inv.invoice_no}</span>,
				},
				{
					key: "patient_name",
					header: t("requests.col.patient"),
					cell: (inv) => (
						<div className="cell-stack">
							<span dir="auto">{inv.patient_name}</span>
							<span className="cell-id">{inv.patient_no}</span>
						</div>
					),
				},
				{
					key: "total",
					header: t("billing.col.total"),
					cell: (inv) => (
						<span className="nowrap" dir="ltr">
							{money(inv.total)}
						</span>
					),
				},
				{
					key: "amount_paid",
					header: t("billing.col.paid"),
					cell: (inv) => (
						<span className="amount--paid nowrap" dir="ltr">
							{money(inv.amount_paid)}
						</span>
					),
				},
				{
					key: "balance",
					header: t("billing.col.balance"),
					cell: (inv) => (
						<span
							className={`nowrap ${inv.balance > 0 ? "amount--due" : "cell-muted"}`}
							dir="ltr"
						>
							{money(inv.balance)}
						</span>
					),
				},
				{
					key: "status",
					header: t("common.status"),
					cell: (inv) => (
						<StatusBadge tone={STATUS_TONES[inv.status] ?? "default"}>
							{STATUS_KEY[inv.status] ? t(STATUS_KEY[inv.status]) : inv.status}
						</StatusBadge>
					),
				},
				{
					key: "actions",
					header: t("common.actions"),
					cell: (inv) => (
						<div className="row-actions">
							<button className="action-btn" onClick={() => onView(inv.id)}>
								{t("common.view")}
							</button>
						</div>
					),
				},
			]}
		/>
	);
}
