import { useEffect, useState } from "react";
import { Field } from "../../components/ui/Field";
import { Modal } from "../../components/ui/Modal";
import { Notice } from "../../components/ui/Notice";
import { useEnterKeyNav } from "../../hooks/useEnterKeyNav";
import { api, errMsg } from "../../lib/api";
import { type User, useAuthStore } from "../../stores/authStore";
import { useT } from "../../i18n/useT";
import { translateError } from "../../i18n/error";

const FORM_ID = "change-password-form";
const MIN_LEN = 8; // keep in sync with MIN_PASSWORD_LEN in auth.rs

interface Props {
  user: User;
  /** Not needed in forced mode, where the dialog cannot be dismissed. */
  onClose?: () => void;
  /**
   * First-login mode: the user must set a new password before using the app.
   * Escape, the backdrop and Cancel are disabled; Sign out is the only way out.
   */
  forced?: boolean;
}

export function ChangePasswordModal({ user, onClose, forced = false }: Props) {
  const t = useT();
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
    const timer = setTimeout(() => {
      const auth = useAuthStore.getState();
      if (auth.session?.user.id === user.id) void auth.logout();
      else onClose?.();
    }, 1200);
    return () => clearTimeout(timer);
  }, [done, onClose, user.id]);

  const ready = !!oldPass && !!newPass && !!confirmPass;

  async function submit() {
    if (!ready || saving) return;

    if (newPass.length < MIN_LEN)
      return setError(t("error.passwordTooShort", { min: MIN_LEN }));
    if (newPass !== confirmPass) return setError(t("error.passwordMismatch"));

    setSaving(true);
    setError(null);
    try {
      await api("cmd_change_password", {
        userId: user.id,
        oldPassword: oldPass,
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
      title={
        forced
          ? t("password.titleForced")
          : t("password.title", { name: user.full_name })
      }
      // Modal calls this on Escape and backdrop click, so a no-op makes it undismissable.
      onClose={forced ? () => {} : close}
      footer={
        done ? (
          forced ? null : (
            <button className="action-btn" onClick={close}>
              {t("common.close")}
            </button>
          )
        ) : (
          <>
            {forced ? (
              <button
                className="action-btn"
                type="button"
                onClick={() => void useAuthStore.getState().logout()}
              >
                {t("shell.signOut")}
              </button>
            ) : (
              <button className="action-btn" type="button" onClick={close}>
                {t("common.cancel")}
              </button>
            )}
            <button
              className="save-btn"
              type="submit"
              form={FORM_ID}
              disabled={saving || !ready}
            >
              {saving ? t("common.saving") : t("password.submit")}
            </button>
          </>
        )
      }
    >
      {done ? (
        <Notice tone="success">{t("password.done")}</Notice>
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
            <div style={{ fontSize: 13, opacity: 0.85 }}>
              {t("password.intro")}
            </div>
          )}
          {error && <div className="error">{translateError(error)}</div>}
          <Field label={t("password.current")}>
            <input
              className="field__input"
              type="password"
              value={oldPass}
              autoFocus
              autoComplete="current-password"
              onChange={(e) => setOldPass(e.target.value)}
            />
          </Field>
          <Field label={t("password.new")}>
            <input
              className="field__input"
              type="password"
              value={newPass}
              autoComplete="new-password"
              onChange={(e) => setNewPass(e.target.value)}
            />
            <div style={{ fontSize: 12, opacity: 0.65, marginTop: 4 }}>
              {t("password.hint", { min: MIN_LEN })}
            </div>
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
