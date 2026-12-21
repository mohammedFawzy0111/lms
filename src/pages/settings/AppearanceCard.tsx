import { Moon, Sun } from "lucide-react";
import { Card } from "../../components/ui/Card";
import { useSettingsStore } from "../../stores/settingsStore";
import { useT } from "../../i18n/useT";

type Theme = "dark" | "light";

function ThemeOption({
	theme,
	active,
	onClick,
	t,
}: {
	theme: Theme;
	active: boolean;
	onClick: () => void;
	t: ReturnType<typeof useT>;
}) {
	return (
		<button
			className={`theme-card${active ? " theme-card--active" : ""}`}
			onClick={onClick}
			aria-pressed={active}
		>
			<div className={`theme-card__preview theme-card__preview--${theme}`}>
				<i />
				<i />
				<i />
				<i />
			</div>
			<div className="theme-card__label">
				{theme === "dark" ? t("shell.dark") : t("shell.light")} {active && "✓"}
			</div>
		</button>
	);
}

/** Theme applies immediately; it is not part of the "Save Changes" form. */
export function AppearanceCard() {
	const t = useT();
	const theme = useSettingsStore((s) => s.settings?.theme);
	const setTheme = useSettingsStore((s) => s.setTheme);
	const isDark = theme !== "light";

	return (
		<Card
			title={t("settings.appearance.title")}
			icon={isDark ? <Moon size={14} /> : <Sun size={14} />}
		>
			<div className="theme-options">
				<ThemeOption
					theme="dark"
					active={isDark}
					onClick={() => setTheme("dark")}
					t={t}
				/>
				<ThemeOption
					theme="light"
					active={!isDark}
					onClick={() => setTheme("light")}
					t={t}
				/>
			</div>
		</Card>
	);
}
