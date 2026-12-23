import { DataTable } from "../../components/ui/CustomTable";
import { StatusBadge } from "../../components/ui/StatusBadge";
import { useT } from "../../i18n/useT";
import { useCan } from "../../lib/permissions";
import { FLAGS, TEXT_OPTIONS } from "./constants";
import { type Edit, isFinal, isNumeric, type TestResult } from "./types";

interface Props {
	rows: TestResult[];
	editFor: (r: TestResult) => Edit;
	onEdit: (itemId: string, key: keyof Edit, value: string) => void;
	/** request_item_id being saved, "all" while finalizing, or null. */
	saving: string | null;
	onSave: (r: TestResult, isDraft: boolean) => void;
}

function FlagCell({ flag }: { flag: string | null }) {
	if (!flag) return <span className="cell-muted">—</span>;
	if (flag === "normal")
		return (
			<span className="flag-ok" title="Normal">
				✓
			</span>
		);
	const f = FLAGS[flag];
	return f ? (
		<StatusBadge tone={f.tone}>{f.label}</StatusBadge>
	) : (
		<span className="cell-muted">{flag}</span>
	);
}

export function ResultsTable({ rows, editFor, onEdit, saving, onSave }: Props) {
	const t = useT();
	const can = useCan();
	const canWrite = can("result.write");

	return (
		<DataTable
			rows={rows}
			getRowKey={(r) => r.request_item_id}
			rowClassName={(r) => (isFinal(r) ? "row--finalized" : undefined)}
			emptyState={t("results.empty")}
			columns={[
				{
					key: "test",
					header: t("common.test"),
					cell: (r) => (
						<div className="cell-stack">
							<span className="cell-id">{r.test_code}</span>
							<span className="result-test-name">{r.test_name}</span>
						</div>
					),
				},
				{
					key: "result",
					header: t("results.col.result"),
					className: "result-input-cell",
					cell: (r) =>
						isNumeric(r) ? (
							<input
								className="field__input result-input"
								type="number"
								step="any"
								placeholder="0.00"
								value={editFor(r).numeric_value}
								disabled={isFinal(r) || !canWrite}
								onChange={(e) =>
									onEdit(r.request_item_id, "numeric_value", e.target.value)
								}
								dir="ltr"
							/>
						) : (
							<select
								className="field__input result-input"
								value={editFor(r).text_value}
								disabled={isFinal(r) || !canWrite}
								onChange={(e) =>
									onEdit(r.request_item_id, "text_value", e.target.value)
								}
								dir="ltr"
							>
								<option value="">—</option>
								{TEXT_OPTIONS.map((o) => (
									<option key={o} value={o}>
										{o}
									</option>
								))}
							</select>
						),
				},
				{
					key: "unit",
					header: t("results.col.unit"),
					cell: (r) => (
						<span className="cell-muted" dir="ltr">
							{r.unit ?? "—"}
						</span>
					),
				},
				{
					key: "reference",
					header: t("results.col.reference"),
					cell: (r) => (
						<div className="cell-stack">
							<span className="cell-muted" dir="ltr">
								{r.ref_min != null && r.ref_max != null
									? `${r.ref_min} – ${r.ref_max}`
									: "—"}
							</span>
							{r.ref_age_group && (
								<span className="ref-note capitalize">
									{r.ref_age_group} · {r.ref_gender}
								</span>
							)}
						</div>
					),
				},
				{
					key: "flag",
					header: t("results.col.flag"),
					cell: (r) => <FlagCell flag={r.flag} />,
				},
				{
					key: "notes",
					header: t("common.notes"),
					cell: (r) => (
						<input
							className="field__input result-input"
							placeholder={t("results.ph.notes")}
							value={editFor(r).notes}
							disabled={isFinal(r) || !canWrite}
							onChange={(e) =>
								onEdit(r.request_item_id, "notes", e.target.value)
							}
						/>
					),
				},
				{
					key: "status",
					header: t("common.status"),
					cell: (r) =>
						isFinal(r) ? (
							<StatusBadge tone="success">{t("results.final")}</StatusBadge>
						) : (
							<StatusBadge>{t("results.draft")}</StatusBadge>
						),
				},
				{
					key: "actions",
					header: t("common.actions"),
					cell: (r) => {
						if (isFinal(r) || !canWrite) return null;
						const mine = saving === r.request_item_id;
						return (
							<div className="row-actions">
								<button
									className="action-btn"
									disabled={!!saving}
									onClick={() => onSave(r, true)}
								>
									{mine ? "..." : t("results.saveDraft")}
								</button>
								<button
									className="save-btn"
									disabled={!!saving}
									onClick={() => onSave(r, false)}
								>
									{mine ? "..." : t("results.finalize")}
								</button>
							</div>
						);
					},
				},
			]}
		/>
	);
}
