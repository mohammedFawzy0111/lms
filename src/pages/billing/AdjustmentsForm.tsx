import { Field } from "../../components/ui/Field";
import { useT } from "../../i18n/useT";
import type { AdjustmentDraft } from "./types";

interface Props {
	value: AdjustmentDraft;
	onChange: (next: AdjustmentDraft) => void;
	onApply: () => void;
	saving: boolean;
}

export function AdjustmentsForm({ value, onChange, onApply, saving }: Props) {
	const t = useT();
	const set = (patch: Partial<AdjustmentDraft>) =>
		onChange({ ...value, ...patch });

	return (
		<div className="stack">
			<div className="modal-grid">
				<Field label={t("billing.adj.discountType")}>
					<select
						className="field__input"
						value={value.discountType}
						onChange={(e) => set({ discountType: e.target.value })}
					>
						<option value="fixed">{t("billing.discountType.fixed")}</option>
						<option value="percent">{t("billing.discountType.percent")}</option>
					</select>
				</Field>
				<Field label={t("billing.adj.discountValue")}>
					<input
						className="field__input"
						type="number"
						step="0.01"
						min="0"
						value={value.discountValue}
						onChange={(e) => set({ discountValue: e.target.value })}
					/>
				</Field>
				<Field label={t("billing.adj.taxPercent")}>
					<input
						className="field__input"
						type="number"
						step="0.01"
						min="0"
						value={value.taxPercent}
						onChange={(e) => set({ taxPercent: e.target.value })}
					/>
				</Field>
				<Field label={t("billing.adj.fees")}>
					<input
						className="field__input"
						type="number"
						step="0.01"
						min="0"
						value={value.additionalFees}
						onChange={(e) => set({ additionalFees: e.target.value })}
					/>
				</Field>
			</div>
			<div>
				<button className="action-btn" onClick={onApply} disabled={saving}>
					{saving ? t("common.saving") : t("billing.adj.apply")}
				</button>
			</div>
		</div>
	);
}
