import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { DetailField } from "../../components/ui/DetailField";
import { Field } from "../../components/ui/Field";
import { Modal } from "../../components/ui/Modal";
import { api, errMsg } from "../../lib/api";
import { dateOnly, money } from "../../lib/format";
import { useCan } from "../../lib/permissions";
import { StatusSelect } from "./StatusSelect";
import type { ReportLogEntry, RequestDetail } from "./types";
import { useT } from "../../i18n/useT";

interface Props {
	requestId: string;
	onClose: () => void;
	/** Called after a status change so the list behind the modal can refresh. */
	onChanged: () => void;
	onPrint: (requestId: string) => void;
}

export function RequestDetailModal({
	requestId,
	onClose,
	onChanged,
	onPrint,
}: Props) {
	const t = useT();
	const navigate = useNavigate();
	const [detail, setDetail] = useState<RequestDetail | null>(null);
	const [history, setHistory] = useState<ReportLogEntry[]>([]);
	const [error, setError] = useState<string | null>(null);

	const can = useCan();

	// Refreshes quietly: the modal keeps showing the old data instead of flashing "Loading...".
	const load = useCallback(async () => {
		try {
			const [d, h] = await Promise.all([
				api<RequestDetail>("cmd_get_request", { id: requestId }),
				api<ReportLogEntry[]>("cmd_list_report_log", { requestId }),
			]);
			setDetail(d);
			setHistory(h);
		} catch (e) {
			setError(errMsg(e));
		}
	}, [requestId]);

	useEffect(() => {
		load();
	}, [load]);

	async function update(cmd: string, args: Record<string, unknown>) {
		setError(null);
		try {
			await api(cmd, args);
			await load();
			onChanged();
		} catch (e) {
			setError(errMsg(e));
		}
	}

	const changeStatus = (status: string) =>
		update("cmd_update_request_status", { id: requestId, status });
	const changeItemStatus = (itemId: string, status: string) =>
		update("cmd_update_item_status", { itemId, status });

	return (
		<Modal
			size="wide"
			title={
				detail
					? `${detail.request_no} — ${detail.patient.full_name}`
					: t("requests.detail.title")
			}
			onClose={onClose}
			footer={
				<>
					<button className="action-btn" onClick={onClose}>
						{t("common.close")}
					</button>
					{detail && can("billing.read") && (
						<button
							className="action-btn"
							onClick={() => navigate(`/billing?request=${detail.id}`)}
						>
							{`💳 ${t("nav.billing")}`}
						</button>
					)}
				</>
			}
		>
			<div className="stack">
				{error && <div className="error">{error}</div>}

				{!detail ? (
					!error && <div className="loading">{t("common.loading")}</div>
				) : (
					<>
						<div className="detail-grid">
							<DetailField
								label={t("patients.col.id")}
								value={detail.patient.patient_no}
							/>
							<DetailField
								label={t("common.priority")}
								value={
									detail.priority === "urgent"
										? t("common.urgent")
										: t("common.normal")
								}
							/>
							<DetailField
								label={t("requests.detail.requestDate")}
								value={dateOnly(detail.request_date)}
							/>
							<DetailField
								label={t("requests.collectionDate")}
								value={dateOnly(detail.collection_date)}
							/>
							<DetailField
								label={t("requests.dueDate")}
								value={dateOnly(detail.due_date)}
							/>
							<DetailField
								label={t("common.notes")}
								value={detail.notes ?? "—"}
							/>
						</div>

						<Field label={t("requests.detail.overallStatus")}>
							<StatusSelect
								value={detail.status}
								onChange={changeStatus}
								disabled={!can("request.status")}
							/>
						</Field>

						<Field label={t("requests.detail.items")}>
							<table className="mini-table">
								<thead>
									<tr>
										<th>{t("common.code")}</th>
										<th>{t("common.test")}</th>
										<th>{t("common.price")}</th>
										<th>{t("common.status")}</th>
									</tr>
								</thead>
								<tbody>
									{detail.items.map((item) => (
										<tr key={item.id}>
											<td className="font-mono">{item.test_code}</td>
											<td>{item.test_name}</td>
											<td>{money(item.price_at_order)}</td>
											<td>
												<StatusSelect
													value={item.status}
													onChange={(s) => changeItemStatus(item.id, s)}
													disabled={!can("request.status")}
												/>
											</td>
										</tr>
									))}
								</tbody>
							</table>
						</Field>

						{history.length > 0 && (
							<Field
								label={t("requests.detail.printHistory", {
									count: history.length,
								})}
							>
								<table className="mini-table">
									<thead>
										<tr>
											<th>{t("requests.detail.printedBy")}</th>
											<th>{t("requests.detail.dateTime")}</th>
											<th></th>
										</tr>
									</thead>
									<tbody>
										{history.map((h) => (
											<tr key={h.id}>
												<td>{h.generated_by_name ?? t("common.unknown")}</td>
												<td className="cell-muted">{h.generated_at}</td>
												<td>
													<button
														className="action-btn"
														onClick={() => onPrint(detail.id)}
													>
														{t("requests.detail.reprint")}
													</button>
												</td>
											</tr>
										))}
									</tbody>
								</table>
							</Field>
						)}
					</>
				)}
			</div>
		</Modal>
	);
}
