import { clsx } from "clsx";
import {
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  FlaskConical,
  LayoutDashboard,
  LogOut,
  Moon,
  Receipt,
  Settings,
  Sun,
  TestTube2,
  UserPlus,
  Users,
} from "lucide-react";
import { type ReactElement, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { can, type Permission } from "../lib/permissions";
import { ChangePasswordModal } from "../pages/users/ChangePasswordModal";
import { useAuthStore } from "../stores/authStore";
import { useRegionalKey, useSettingsStore } from "../stores/settingsStore";
import { Notice } from "./ui/Notice";
import { type TKey, ROLE_KEY } from "../i18n";
import { useT } from "../i18n/useT";
import "./styles/Shell.css";

const NAV: {
  to: string;
  labelKey: TKey;
  icon: ReactElement;
  end?: boolean;
  perm?: Permission; // hidden unless the role has it
}[] = [
  {
    to: "/",
    labelKey: "nav.dashboard",
    icon: <LayoutDashboard size={15} />,
    end: true,
  },
  {
    to: "/requests",
    labelKey: "nav.requests",
    icon: <ClipboardList size={15} />,
  },
  {
    to: "/billing",
    labelKey: "nav.billing",
    icon: <Receipt size={15} />,
    perm: "billing.read",
  },
  {
    to: "/investigations",
    labelKey: "nav.investigations",
    icon: <TestTube2 size={15} />,
  },
  { to: "/patients", labelKey: "nav.patients", icon: <UserPlus size={15} /> },
  {
    to: "/users",
    labelKey: "nav.users",
    icon: <Users size={15} />,
    perm: "users.manage",
  },
  { to: "/settings", labelKey: "nav.settings", icon: <Settings size={15} /> },
];

export default function Shell() {
  const t = useT();
  const [collapsed, setCollapsed] = useState(false);
  const user = useAuthStore((s) => s.session?.user);
  const logout = useAuthStore((s) => s.logout);
  const settings = useSettingsStore((s) => s.settings);
  const setTheme = useSettingsStore((s) => s.setTheme);
  const regionalKey = useRegionalKey();
  const navigate = useNavigate();
  const location = useLocation();
  const denied =
    (location.state as { denied?: boolean } | null)?.denied === true;
  const visibleNav = NAV.filter((i) => !i.perm || can(user?.role, i.perm));
  const isDark = (settings?.theme ?? "dark") === "dark";

  async function handleLogout() {
    await logout();
    navigate("/login", { replace: true });
  }

  return (
    <div className={clsx("shell", collapsed && "shell--collapsed")}>
      <aside className="sidebar">
        {/* Brand */}
        <div className="sidebar__brand">
          <div className="sidebar__logo">
            <FlaskConical size={15} />
          </div>
          {!collapsed && (
            <span className="sidebar__brand-name truncate">
              {settings?.lab_name ?? "LMS"}
            </span>
          )}
        </div>

        {/* Collapse toggle */}
        <button
          className="sidebar__toggle"
          onClick={() => setCollapsed((c) => !c)}
          title={collapsed ? t("shell.expand") : t("shell.collapse")}
        >
          {collapsed ? <ChevronRight size={13} /> : <ChevronLeft size={13} />}
        </button>

        {/* Nav */}
        <nav className="sidebar__nav">
          {visibleNav.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                clsx("nav-item", isActive && "nav-item--active")
              }
              title={collapsed ? t(item.labelKey) : undefined}
            >
              <span className="nav-item__icon">{item.icon}</span>
              {!collapsed && (
                <span className="nav-item__label">{t(item.labelKey)}</span>
              )}
            </NavLink>
          ))}
        </nav>

        <div className="sidebar__spacer" />

        {/* Footer */}
        <div className="sidebar__footer">
          {/* Theme toggle */}
          <button
            className="sidebar__foot-btn"
            onClick={() => setTheme(isDark ? "light" : "dark")}
            title={isDark ? t("shell.lightMode") : t("shell.darkMode")}
          >
            {isDark ? <Sun size={14} /> : <Moon size={14} />}
            {!collapsed && (
              <span>{isDark ? t("shell.light") : t("shell.dark")}</span>
            )}
          </button>

          {/* User */}
          {user && (
            <div className="sidebar__user">
              <div className="sidebar__avatar">
                {user.full_name.charAt(0).toUpperCase()}
              </div>
              {!collapsed && (
                <div className="sidebar__user-info">
                  <span className="sidebar__user-name truncate">
                    {user.full_name}
                  </span>
                  <span className="sidebar__user-role">
                    {ROLE_KEY[user.role] ? t(ROLE_KEY[user.role]) : user.role}
                  </span>
                </div>
              )}
            </div>
          )}

          {/* Logout */}
          <button
            className="sidebar__foot-btn sidebar__foot-btn--danger"
            onClick={handleLogout}
            title={t("shell.signOut")}
          >
            <LogOut size={14} />
            {!collapsed && <span>{t("shell.signOut")}</span>}
          </button>
        </div>
      </aside>

      {/* Main */}
      <main className="shell__main">
        {user?.must_change_password ? (
          // First login: nothing else is usable until the password is replaced.
          <ChangePasswordModal user={user} forced />
        ) : (
          <>
            {denied && (
              <div style={{ padding: "12px 24px 0" }}>
                <Notice tone="error">{t("shell.denied")}</Notice>
              </div>
            )}
            <Outlet key={regionalKey} />
          </>
        )}
      </main>
    </div>
  );
}
