import { useEffect, useState } from "react";
import { Field } from "../../components/ui/Field";
import { Modal } from "../../components/ui/Modal";
import { Notice } from "../../components/ui/Notice";
import { api, errMsg } from "../../lib/api";
import { useEnterKeyNav } from "../../hooks/useEnterKeyNav";
import { useAuthStore, type User } from "../../stores/authStore";

const FORM_ID = "change-password-form";
const MIN_LEN = 8;

interface Props {
  user: User;
  onClose?: () => void;
  forced?: boolean;
}

export function ChangePasswordModal({ user, onClose, forced }: Props) {
  const [oldPass, setOldPass] = useState("");
  const [newPass, setNewPass] = useState("");
  const [confirmPass, setConfirmPass] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const enterKeyProps = useEnterKeyNav();

  const close = () => onClose?.();

  // After success, close shortly. Changing your own password ends your sessions,
  // so sign out and let the Login page take over. The cleanup cancels the timer if the user closes first.
  useEffect(() => {
    if (!done) return;
    const t = setTimeout(() => {
      const auth = useAuthStore.getState();
      if (auth.session?.user.id === user.id) void auth.logout();
      else onClose?.();
    }, 1200);
    return () => clearTimeout(t);
  }, [done, onClose, user.id]);

  const ready = !!oldPass && !!newPass && !!confirmPass;

  async function submit() {
    if (!ready || saving) return;
    if (newPass.length < MIN_LEN) return setError(`The new password must be at least ${MIN_LEN} charcters`);
    if (newPass !== confirmPass) return setError("The new passwords don't match");
    setSaving(true);
    setError(null);
    try {
      await api("cmd_change_password", { userId: user.id, oldPassword: oldPass, newPassword: newPass });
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
      title={forced ? "Choose a new password" : `Change Password — ${user.full_name}`}
      onClose={forced ? () => {} : close}
      footer={
        done ? (
          forced ? null : <button className="action-btn" onClick={onClose}>Close</button>
        ) : (
          <>
          {forced ? (
            <button className="action-btn" type="button" onClick={() => void useAuthStore.getState().logout()}> Sign out </button>
          ) : (
          <button className="action-btn" onClick={onClose}>Cancel</button>
          )}
            <button className="save-btn" type="submit" form={FORM_ID} disabled={saving || !ready}>
              {saving ? "Saving..." : "Change Password"}
            </button>
          </>
        )}
    >
      {done ? (
        <Notice tone="success">Password changed. Please sign in again.</Notice>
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
        {forced && (
          <div style={{ fontSize: 13, opacity: 0.8 }}>
            For security you must replace the temporary password before using the app.
          </div>
        )}
          {error && <div className="error">{error}</div>}
          <Field label="Current Password">
            <input className="field__input" type="password" value={oldPass} autoFocus autoComplete="current-password" onChange={(e) => setOldPass(e.target.value)} />
          </Field>
          <Field label="New Password">
            <input className="field__input" type="password" value={newPass} autoComplete="new-password" onChange={(e) => setNewPass(e.target.value)} />
          </Field>
          <Field label="Confirm New Password">
            <input className="field__input" type="password" value={confirmPass} autoComplete="new-password" onChange={(e) => setConfirmPass(e.target.value)} />
          </Field>
        </form>
      )}
    </Modal>
  );
}
