import { DataTable } from "../../components/ui/CustomTable";
import { StatusBadge } from "../../components/ui/StatusBadge";
import { ROLE_KEY } from "../../i18n";
import { useT } from "../../i18n/useT";
import { dateOnly } from "../../lib/format";
import type { User } from "../../stores/authStore";

interface Props {
	rows: User[];
	loading: boolean;
	currentUserId: string | undefined;
	currentRole: User["role"] | undefined;
	onResetPassword: (u: User) => void;
	onToggleActive: (u: User) => void;
	onChangePassword: (u: User) => void;
}

export function UsersTable({
	rows,
	loading,
	currentUserId,
	currentRole,
	onResetPassword,
	onToggleActive,
	onChangePassword,
}: Props) {
	const t = useT();
	return (
		<DataTable
			rows={rows}
			loadingState={loading}
			getRowKey={(u) => u.id}
			emptyState={t("users.empty")}
			columns={[
				{
					key: "full_name",
					header: t("patients.col.name"),
					cell: (u) => (
						<div className="user-cell">
							<div className="user-avatar">
								{u.full_name.charAt(0).toUpperCase()}
							</div>
							<span>{u.full_name}</span>
						</div>
					),
				},
				{
					key: "username",
					header: t("users.col.username"),
					cell: (u) => (
						<span className="font-mono cell-muted" dir="ltr">
							{u.username}
						</span>
					),
				},
				{
					key: "role",
					header: t("users.col.role"),
					cell: (u) => (
						<span className={`role-badge role-badge--${u.role}`}>
							{ROLE_KEY[u.role] ? t(ROLE_KEY[u.role]) : u.role}
						</span>
					),
				},
				{
					key: "status",
					header: t("common.status"),
					cell: (u) => (
						<StatusBadge tone={u.is_active ? "success" : "default"}>
							{u.is_active ? t("users.active") : t("users.inactive")}
						</StatusBadge>
					),
				},
				{
					key: "created_at",
					header: t("users.col.created"),
					className: "col-hide-sm",
					cell: (u) => (
						<span className="cell-muted nowrap">{dateOnly(u.created_at)}</span>
					),
				},
				{
					key: "actions",
					header: t("common.actions"),
					cell: (u) => (
						<div className="row-actions">
							<button
								className="action-btn"
								disabled={u.id === currentUserId}
								title={
									u.id === currentUserId
										? t("error.cannotDisableSelf")
										: undefined
								}
								onClick={() => onToggleActive(u)}
							>
								{u.is_active ? t("users.disable") : t("users.enable")}
							</button>
							{u.id === currentUserId && (
								<button
									className="action-btn"
									onClick={() => onChangePassword(u)}
								>
									{t("users.changePassword")}
								</button>
							)}
							{currentRole === "admin" && u.role !== "admin" && (
								<button
									className="action-btn"
									onClick={() => onResetPassword(u)}
								>
									{t("users.resetPassword")}
								</button>
							)}
						</div>
					),
				},
			]}
		/>
	);
}
