import { useState } from "react";
import { Page } from "../components/ui/Page";
import { api, errMsg } from "../lib/api";
import { type User, useAuthStore } from "../stores/authStore";
import { ChangePasswordModal } from "./users/ChangePasswordModal";
import { CreateUserModal } from "./users/CreateUserModal";
import { ResetPasswordModal } from "./users/ResetPasswordModal";
import { UsersTable } from "./users/UsersTable";
import { useUserList } from "./users/useUserList";
import "./styles/Users.css";
import { useT } from "../i18n/useT";

export default function Users() {
	const t = useT();
	const currentUser = useAuthStore((s) => s.session?.user);
	const { users, loading, error, setError, reload } = useUserList();
	const [showCreate, setShowCreate] = useState(false);
	const [passwordFor, setPasswordFor] = useState<User | null>(null);
	const [resetFor, setResetFor] = useState<User | null>(null);

	async function toggleActive(u: User) {
		if (!currentUser) return;
		try {
			await api("cmd_set_user_active", {
				targetId: u.id,
				active: !u.is_active,
			});
			await reload();
		} catch (e) {
			setError(errMsg(e));
		}
	}

	return (
		<Page
			title={t("nav.users")}
			subtitle={t("users.subtitle")}
			actionBtn={
				<button className="save-btn" onClick={() => setShowCreate(true)}>
					{t("users.new")}
				</button>
			}
		>
			{error && <div className="error">{error}</div>}

			<UsersTable
				rows={users}
				loading={loading}
				currentUserId={currentUser?.id}
				currentRole={currentUser?.role}
				onResetPassword={setResetFor}
				onToggleActive={toggleActive}
				onChangePassword={setPasswordFor}
			/>

			{showCreate && (
				<CreateUserModal
					onClose={() => setShowCreate(false)}
					onCreated={reload}
				/>
			)}
			{passwordFor && (
				<ChangePasswordModal
					user={passwordFor}
					onClose={() => setPasswordFor(null)}
				/>
			)}
			{resetFor && (
				<ResetPasswordModal user={resetFor} onClose={() => setResetFor(null)} />
			)}
		</Page>
	);
}
