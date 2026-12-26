import { useT } from "../../i18n/useT";
import { formatDateTime, money } from "../../lib/format";
import { PAYMENT_METHODS } from "./constants";
import type { Payment } from "./types";

interface Props {
	payments: Payment[];
	onReprint: (paymentId: string) => void;
}

export function PaymentHistory({ payments, onReprint }: Props) {
	const t = useT();

	function methodLabel(code: string) {
		const m = PAYMENT_METHODS.find((m) => m.value === code);
		return m ? t(m.key) : code;
	}
	return (
		<table className="mini-table">
			<thead>
				<tr>
					<th>{t("billing.history.receiptNo")}</th>
					<th>{t("billing.pay.amount")}</th>
					<th>{t("billing.pay.method")}</th>
					<th>{t("common.date")}</th>
					<th></th>
				</tr>
			</thead>
			<tbody>
				{payments.map((p) => (
					<tr key={p.id}>
						<td className="cell-id">{p.receipt_no}</td>
						<td dir="ltr">{money(p.amount)}</td>
						<td>{methodLabel(p.method)}</td>
						<td className="cell-muted">{formatDateTime(p.paid_at)}</td>
						<td>
							<button className="action-btn" onClick={() => onReprint(p.id)}>
								{t("common.reprint")}
							</button>
						</td>
					</tr>
				))}
			</tbody>
		</table>
	);
}
