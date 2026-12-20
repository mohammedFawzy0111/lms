import { AlertCircle, Eye, EyeOff, FlaskConical, LogIn } from "lucide-react";
import { type ChangeEvent, useState } from "react";
import { useAuthStore } from "../stores/authStore";
import "./styles/Login.css";
import { useT } from "../i18n/useT";
import { translateError } from "../i18n/error";

export default function Login() {
  const t = useT();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const { login, isLoading, error, clearError } = useAuthStore();

  async function handleSubmit(e: ChangeEvent) {
    e.preventDefault();
    clearError();
    if (!username.trim() || !password) return;
    try {
      await login(username.trim(), password);
    } catch {}
  }

  return (
    <div className="login-shell">
      <div className="login-bg">
        <div className="login-bg__orb login-bg__orb--1" />
        <div className="login-bg__orb login-bg__orb--2" />
        <div className="login-bg__grid" />
      </div>

      <div className="login-card anim-fade-in">
        <div className="login-card__brand">
          <div className="login-card__logo">
            <FlaskConical size={24} />
          </div>
          <div>
            <h1 className="login-card__title">{t("login.title")}</h1>
            <p className="login-card__sub">{t("login.subtitle")}</p>
          </div>
        </div>

        <form className="login-card__form" onSubmit={handleSubmit}>
          <div className="field">
            <label className="field__label">{t("login.username")}</label>
            <input
              className="field__input"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder={t("login.usernamePlaceholder")}
              autoFocus
              disabled={isLoading}
            />
          </div>

          <div className="field">
            <label className="field__label">{t("login.password")}</label>
            <div className="field__wrap">
              <input
                className="field__input"
                type={showPass ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={t("login.passwordPlaceholder")}
                disabled={isLoading}
              />
              <button
                type="button"
                className="field__eye"
                onClick={() => setShowPass((p) => !p)}
                title={
                  showPass ? t("login.hidePassword") : t("login.showPassword")
                }
              >
                {showPass ? <EyeOff size={14} /> : <Eye size={14} />}
              </button>
            </div>
          </div>

          {error && (
            <div className="login-error">
              <AlertCircle size={13} />
              <span>{translateError(error)}</span>
            </div>
          )}

          <button
            type="submit"
            className="login-btn"
            disabled={isLoading || !username.trim() || !password}
          >
            {isLoading ? (
              <span className="anim-spin login__spin">◌</span>
            ) : (
              <LogIn size={14} />
            )}
            <span>{isLoading ? t("login.signingIn") : t("login.signIn")}</span>
          </button>
        </form>

        <p className="login-card__hint">
          {t("login.defaultHint")}{" "}
          <span className="font-mono">admin / admin</span>
        </p>
      </div>
    </div>
  );
}
