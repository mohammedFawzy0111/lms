import { useState } from "react";
import { Field } from "../../components/ui/Field";
import { Modal } from "../../components/ui/Modal";
import { useEnterKeyNav } from "../../hooks/useEnterKeyNav";
import { api, errMsg } from "../../lib/api";
import type { User } from "../../stores/authStore";
import { ROLES } from "./constants";
import { useT } from "../../i18n/useT";
import { ROLE_KEY } from "../../i18n";

interface Props {
	onClose: () => void;
	onCreated: () => void;
}

const FORM_ID = "create-user-form";

export function CreateUserModal({ onClose, onCreated }: Props) {
	const t = useT();
	const [form, setForm] = useState({
		full_name: "",
		username: "",
		password: "",
		role: "technician",
	});
	const [saving, setSaving] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const enterKeyProps = useEnterKeyNav();

	const set = (key: keyof typeof form, value: string) =>
		setForm((f) => ({ ...f, [key]: value }));
	const ready =
		!!form.full_name.trim() && !!form.username.trim() && !!form.password;

	async function submit() {
		if (!ready || saving) return;
		setSaving(true);
		setError(null);
		try {
			await api<User>("cmd_create_user", {
				username: form.username.trim(),
				password: form.password,
				fullName: form.full_name.trim(),
				role: form.role,
			});
			onCreated();
			onClose();
		} catch (e) {
			setError(errMsg(e));
			setSaving(false);
		}
	}

	return (
		<Modal
			title={t("users.new.title")}
			onClose={onClose}
			footer={
				<>
					<button className="action-btn" onClick={onClose}>
						{t("common.cancel")}
					</button>
					<button
						className="save-btn"
						type="submit"
						form={FORM_ID}
						disabled={saving || !ready}
					>
						{saving ? t("requests.creating") : t("users.create")}
					</button>
				</>
			}
		>
			<form
				id={FORM_ID}
				className="stack"
				{...enterKeyProps}
				onSubmit={(e) => {
					e.preventDefault();
					submit();
				}}
			>
				{error && <div className="error">{error}</div>}
				<div className="modal-grid">
					<Field label={t("users.form.fullName")}>
						<input
							className="field__input"
							value={form.full_name}
							placeholder={t("users.ph.fullName")}
							autoFocus
							onChange={(e) => set("full_name", e.target.value)}
						/>
					</Field>
					<Field label={t("users.col.username")}>
						<input
							className="field__input"
							value={form.username}
							placeholder={t("users.ph.username")}
							autoComplete="off"
							onChange={(e) => set("username", e.target.value)}
							dir="ltr"
						/>
					</Field>
					<Field label={t("users.col.role")}>
						<select
							className="field__input"
							value={form.role}
							onChange={(e) => set("role", e.target.value)}
						>
							{ROLES.map((r) => (
								<option key={r} value={r}>
									{ROLE_KEY[r] ? t(ROLE_KEY[r]) : r}
								</option>
							))}
						</select>
					</Field>
					<Field label={t("users.form.password")}>
						<input
							className="field__input"
							type="password"
							value={form.password}
							placeholder="••••••••"
							autoComplete="new-password"
							onChange={(e) => set("password", e.target.value)}
							dir="ltr"
						/>
					</Field>
				</div>
			</form>
		</Modal>
	);
}
