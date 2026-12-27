import { useCallback, useEffect, useState } from "react";
import { useConfirm } from "../../components/ui/ConfirmDialog";
import { Modal } from "../../components/ui/Modal";
import { api, errMsg } from "../../lib/api";
import { useCan } from "../../lib/permissions";
import type { Investigation, ReferenceRange } from "./types";
import { AGE_GROUPS, GENDERS } from "./types";
import { useT } from "../../i18n/useT";
import { ageGroupLabel, refGenderLabel } from "./labels";

const EMPTY = {
	age_group: "adult",
	gender: "any",
	min_value: "",
	max_value: "",
};
const numOrNull = (v: string) => (v === "" ? null : parseFloat(v));

export function ReferenceRangesModal({
	investigation,
	onClose,
}: {
	investigation: Investigation;
	onClose: () => void;
}) {
	const t = useT();
	const [ranges, setRanges] = useState<ReferenceRange[]>([]);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);
	const [draft, setDraft] = useState(EMPTY);
	const can = useCan();
	const confirm = useConfirm();

	const load = useCallback(async () => {
		try {
			setRanges(
				await api<ReferenceRange[]>("cmd_list_reference_ranges", {
					investigationId: investigation.id,
				}),
			);
		} catch (e) {
			setError(errMsg(e));
		} finally {
			setLoading(false);
		}
	}, [investigation.id]);

	useEffect(() => {
		load();
	}, [load]);

	async function run(action: () => Promise<unknown>) {
		setError(null);
		try {
			await action();
			await load();
		} catch (e) {
			setError(errMsg(e));
		}
	}

	const addRange = () =>
		run(async () => {
			await api("cmd_add_reference_range", {
				investigationId: investigation.id,
				range: {
					age_group: draft.age_group,
					gender: draft.gender,
					min_value: numOrNull(draft.min_value),
					max_value: numOrNull(draft.max_value),
				},
			});
			setDraft(EMPTY);
		});

	const removeRange = async (id: string) => {
		const ok = await confirm({
			title: t("inv.ranges.remove.title"),
			message: t("inv.ranges.remove.message"),
			confirmLabel: t("common.remove"),
			tone: "danger",
		});
		if (!ok) return;
		return run(() => api("cmd_delete_reference_range", { id }));
	};

	const setField = (k: keyof typeof EMPTY, v: string) =>
		setDraft((p) => ({ ...p, [k]: v }));

	return (
		<Modal
			size="wide"
			title={t("inv.ranges.title", {
				name: investigation.test_name,
				unit: investigation.unit ?? t("inv.ranges.noUnit"),
			})}
			onClose={onClose}
			footer={
				<button className="action-btn" onClick={onClose}>
					{t("common.close")}
				</button>
			}
		>
			<div className="stack">
				{error && <div className="error">{error}</div>}

				{loading ? (
					<div className="loading">{t("common.loading")}</div>
				) : (
					<table className="mini-table">
						<thead>
							<tr>
								<th>{t("inv.ranges.ageGroup")}</th>
								<th>{t("common.gender")}</th>
								<th>{t("inv.ranges.min")}</th>
								<th>{t("inv.ranges.max")}</th>
								<th></th>
							</tr>
						</thead>
						<tbody>
							{ranges.map((r) => (
								<tr key={r.id}>
									<td>{ageGroupLabel(t, r.age_group)}</td>
									<td>{refGenderLabel(t, r.gender)}</td>
									<td dir="ltr">{r.min_value ?? "—"}</td>
									<td dir="ltr">{r.max_value ?? "—"}</td>
									<td>
										{can("catalogue.edit") && (
											<button
												className="action-btn"
												onClick={() => removeRange(r.id)}
											>
												{t("common.remove")}
											</button>
										)}
									</td>
								</tr>
							))}
							<tr>
								<td>
									<select
										className="field__input"
										value={draft.age_group}
										onChange={(e) => setField("age_group", e.target.value)}
									>
										{AGE_GROUPS.map((g) => (
											<option key={g} value={g}>
												{ageGroupLabel(t, g)}
											</option>
										))}
									</select>
								</td>
								<td>
									<select
										className="field__input"
										value={draft.gender}
										onChange={(e) => setField("gender", e.target.value)}
									>
										{GENDERS.map((g) => (
											<option key={g} value={g}>
												{refGenderLabel(t, g)}
											</option>
										))}
									</select>
								</td>
								<td>
									<input
										className="field__input"
										type="number"
										step="0.01"
										value={draft.min_value}
										onChange={(e) => setField("min_value", e.target.value)}
										dir="ltr"
									/>
								</td>
								<td>
									<input
										className="field__input"
										type="number"
										step="0.01"
										value={draft.max_value}
										onChange={(e) => setField("max_value", e.target.value)}
										dir="ltr"
									/>
								</td>
								{can("catalogue.edit") && (
									<td>
										<button className="save-btn" onClick={addRange}>
											{t("common.add")}
										</button>
									</td>
								)}
							</tr>
						</tbody>
					</table>
				)}
			</div>
		</Modal>
	);
}
