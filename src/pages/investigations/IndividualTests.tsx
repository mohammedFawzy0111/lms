import { useEffect, useState } from "react";
import { CatTabs } from "../../components/ui/CatTabs";
import { useConfirm } from "../../components/ui/ConfirmDialog";
import { DataTable } from "../../components/ui/CustomTable";
import { StatusBadge } from "../../components/ui/StatusBadge";
import { api, errMsg } from "../../lib/api";
import { money } from "../../lib/format";
import { useCan } from "../../lib/permissions";
import type { Category, Investigation } from "./types";
import type { useInvestigationList } from "./useInvestigationList";
import { useT } from "../../i18n/useT";

interface Props {
	categories: Category[];
	list: ReturnType<typeof useInvestigationList>;
	onEdit: (inv: Investigation) => void;
	onRanges: (inv: Investigation) => void;
}

export function IndividualTests({ categories, list, onEdit, onRanges }: Props) {
	const t = useT();
	const confirm = useConfirm();
	const { items, loading, load, reload, setError } = list;
	const [activeCat, setActiveCat] = useState<string | null>(null);
	const [query, setQuery] = useState("");

	const can = useCan();

	// Debounced fetch whenever the filter changes (also runs on first mount).
	useEffect(() => {
		const timer = setTimeout(() => load(activeCat, query), 200);
		return () => clearTimeout(timer);
	}, [activeCat, query, load]);

	async function run(action: () => Promise<unknown>) {
		try {
			await action();
			await reload();
		} catch (e) {
			setError(errMsg(e));
		}
	}

	const toggleActive = (inv: Investigation) =>
		run(() =>
			api("cmd_set_investigation_active", {
				id: inv.id,
				active: !inv.is_active,
			}),
		);

	const remove = async (inv: Investigation) => {
		const ok = await confirm({
			title: t("inv.delete.title"),
			message: t("inv.delete.message", {
				name: inv.test_name,
				code: inv.test_code,
			}),
			confirmLabel: t("common.delete"),
			tone: "danger",
		});
		if (!ok) return;
		return run(() => api("cmd_delete_investigation", { id: inv.id }));
	};

	return (
		<>
			<div className="toolbar">
				<CatTabs
					categories={categories.map((c) => c.id)}
					categoriesLabels={Object.fromEntries(
						categories.map((c) => [c.id, c.name]),
					)}
					onSelect={(v) => setActiveCat(v || null)}
				/>
				<input
					className="field__input search"
					placeholder={t("inv.search")}
					value={query}
					onChange={(e) => setQuery(e.target.value)}
				/>
			</div>

			<DataTable
				loadingState={loading}
				emptyState={t("inv.empty")}
				sticky={false}
				rows={items}
				getRowKey={(r) => r.id}
				columns={[
					{
						key: "test_code",
						header: t("common.code"),
						cell: (s) => <span className="font-mono">{s.test_code}</span>,
					},
					{
						key: "test_name",
						header: t("inv.col.name"),
						cell: (s) => <span dir="auto">{s.test_name}</span>,
					},
					{
						key: "category_name",
						header: t("inv.col.category"),
						cell: (s) => (
							<span className="cell-muted" dir="auto">
								{s.category_name ?? "—"}
							</span>
						),
					},
					{
						key: "unit",
						header: t("results.col.unit"),
						cell: (s) => (
							<span className="cell-muted" dir="ltr">
								{s.unit ?? "—"}
							</span>
						),
					},
					{
						key: "cost",
						header: t("inv.col.cost"),
						cell: (s) => <span dir="ltr">{money(s.cost)}</span>,
					},
					{
						key: "is_active",
						header: t("common.status"),
						cell: (s) => (
							<StatusBadge tone={s.is_active ? "success" : "danger"}>
								{s.is_active ? t("common.active") : t("common.disabled")}
							</StatusBadge>
						),
					},
					{
						key: "actions",
						header: t("common.actions"),
						cell: (s) => (
							<div className="row-actions">
								<button className="action-btn" onClick={() => onRanges(s)}>
									{t("inv.ranges")}
								</button>
								{can("catalogue.edit") && (
									<>
										<button className="action-btn" onClick={() => onEdit(s)}>
											{t("common.edit")}
										</button>
										<button
											className="action-btn"
											onClick={() => toggleActive(s)}
										>
											{s.is_active ? t("common.disable") : t("common.enable")}
										</button>
										<button
											className="action-btn action-btn--danger"
											onClick={() => remove(s)}
										>
											{t("common.delete")}
										</button>
									</>
								)}
							</div>
						),
					},
				]}
			/>
		</>
	);
}
