import { useCallback, useEffect, useState } from "react";
import { useConfirm } from "../../components/ui/ConfirmDialog";
import { DataTable } from "../../components/ui/CustomTable";
import { StatusBadge } from "../../components/ui/StatusBadge";
import { api, errMsg } from "../../lib/api";
import { useCan } from "../../lib/permissions";
import { ProfileFormModal } from "./ProfileFormModal";
import type { Profile } from "./types";
import { useT, useTp } from "../../i18n/useT";

interface Props {
	showForm: Profile | null | "new";
	setShowForm: (v: Profile | null | "new") => void;
}

export function ProfilesView({ showForm, setShowForm }: Props) {
	const t = useT();
	const tp = useTp();
	const confirm = useConfirm();
	const [profiles, setProfiles] = useState<Profile[]>([]);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);
	const can = useCan();

	const load = useCallback(async () => {
		try {
			setProfiles(await api<Profile[]>("cmd_list_profiles"));
		} catch (e) {
			setError(errMsg(e));
		} finally {
			setLoading(false);
		}
	}, []);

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

	const toggleActive = (p: Profile) =>
		run(() =>
			api("cmd_set_profile_active", { id: p.id, active: !p.is_active }),
		);

	const remove = async (p: Profile) => {
		const ok = await confirm({
			title: t("inv.prof.delete.title"),
			message: t("inv.prof.delete.message", { name: p.name }),
			confirmLabel: t("common.delete"),
			tone: "danger",
		});
		if (!ok) return;
		return run(() => api("cmd_delete_profile", { id: p.id }));
	};

	return (
		<>
			{error && <div className="error">{error}</div>}

			<DataTable
				loadingState={loading}
				emptyState={t("inv.prof.empty")}
				sticky={false}
				rows={profiles}
				getRowKey={(p) => p.id}
				columns={[
					{
						key: "name",
						header: t("patients.col.name"),
						cell: (p) => <strong dir="auto">{p.name}</strong>,
					},
					{
						key: "description",
						header: t("common.description"),
						cell: (p) => (
							<span className="cell-muted" dir="auto">
								{p.description ?? "—"}
							</span>
						),
					},
					{
						key: "test_count",
						header: t("requests.col.tests"),
						cell: (p) => (
							<span className="badge-count">
								{tp("requests.testCount", p.test_count)}
							</span>
						),
					},
					{
						key: "is_active",
						header: t("common.status"),
						cell: (p) => (
							<StatusBadge tone={p.is_active ? "success" : "danger"}>
								{p.is_active ? t("common.active") : t("common.disabled")}
							</StatusBadge>
						),
					},
					{
						key: "actions",
						header: t("common.actions"),
						cell: (p) => (
							<div className="row-actions">
								{can("catalogue.edit") && (
									<>
										<button
											className="action-btn"
											onClick={() => setShowForm(p)}
										>
											{t("common.edit")}
										</button>
										<button
											className="action-btn"
											onClick={() => toggleActive(p)}
										>
											{p.is_active ? t("common.disable") : t("common.enable")}
										</button>
										<button
											className="action-btn action-btn--danger"
											onClick={() => remove(p)}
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

			{showForm && (
				<ProfileFormModal
					profile={showForm === "new" ? null : showForm}
					onClose={() => setShowForm(null)}
					onSaved={load}
				/>
			)}
		</>
	);
}
