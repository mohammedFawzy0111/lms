import { useEffect, useState } from "react";
import { Field } from "../../components/ui/Field";
import { Modal } from "../../components/ui/Modal";
import { Notice } from "../../components/ui/Notice";
import { useEnterKeyNav } from "../../hooks/useEnterKeyNav";
import { api, errMsg } from "../../lib/api";
import type { User } from "../../stores/authStore";
import { useT } from "../../i18n/useT";

const FORM_ID = "reset-password-form";

interface Props {
	user: User;
	onClose: () => void;
}

export function ResetPasswordModal({ user, onClose }: Props) {
	const t = useT();
	const [newPass, setNewPass] = useState("");
	const [confirmPass, setConfirmPass] = useState("");
	const [saving, setSaving] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [done, setDone] = useState(false);
	const enterKeyProps = useEnterKeyNav();

	useEffect(() => {
		if (!done) return;
		const timer = setTimeout(onClose, 1200);
		return () => clearTimeout(timer);
	}, [done, onClose]);

	const ready = !!newPass && !!confirmPass;

	async function submit() {
		if (!ready || saving) return;
		if (newPass !== confirmPass) return setError(t("error.passwordMismatch"));
		setSaving(true);
		setError(null);
		try {
			await api("cmd_reset_password", {
				userId: user.id,
				newPassword: newPass,
			});
			setDone(true);
		} catch (e) {
			setError(errMsg(e));
		} finally {
			setSaving(false);
		}
	}

	return (
		<Modal
			size="sm"
			title={t("users.reset.title", { name: user.full_name })}
			onClose={onClose}
			footer={
				done ? (
					<button className="action-btn" onClick={onClose}>
						{t("common.close")}
					</button>
				) : (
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
							{saving ? t("common.saving") : t("users.reset.submit")}
						</button>
					</>
				)
			}
		>
			{done ? (
				<Notice tone="success">
					{t("users.reset.done", { name: user.full_name })}
				</Notice>
			) : (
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
					<Field label={t("password.new")}>
						<input
							className="field__input"
							type="password"
							value={newPass}
							autoFocus
							autoComplete="new-password"
							onChange={(e) => setNewPass(e.target.value)}
						/>
					</Field>
					<Field label={t("password.confirm")}>
						<input
							className="field__input"
							type="password"
							value={confirmPass}
							autoComplete="new-password"
							onChange={(e) => setConfirmPass(e.target.value)}
						/>
					</Field>
				</form>
			)}
		</Modal>
	);
}
