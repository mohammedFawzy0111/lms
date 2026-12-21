import { Page } from "../components/ui/Page";
import { useT } from "../i18n/useT";
import { useSettingsStore } from "../stores/settingsStore";
import { SettingsEditor } from "./settings/SettingsEditor";
import "./styles/Settings.css";

export default function SettingsPage() {
	const t = useT();
	const settings = useSettingsStore((s) => s.settings);
	const isLoading = useSettingsStore((s) => s.isLoading);
	const load = useSettingsStore((s) => s.load);

	if (!settings) {
		return (
			<Page title={t("nav.settings")}>
				{isLoading ? (
					<div className="loading">{t("common.loading")}</div>
				) : (
					<div className="empty">
						{t("settings.loadFailed")}{" "}
						<button className="action-btn" onClick={load}>
							{t("settings.retry")}
						</button>
					</div>
				)}
			</Page>
		);
	}

	return <SettingsEditor settings={settings} />;
}
