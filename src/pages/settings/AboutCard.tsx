import { Info } from "lucide-react";
import { useEffect, useState } from "react";
import { Card } from "../../components/ui/Card";
import { Notice } from "../../components/ui/Notice";
import { useT } from "../../i18n/useT";
import { api, errMsg } from "../../lib/api";
import { useCan } from "../../lib/permissions";

interface AppInfo {
	version: string;
	os: string;
	data_dir: string;
	db_path: string;
	log_dir: string;
}

export function AboutCard() {
	const t = useT();
	const can = useCan();
	const [info, setInfo] = useState<AppInfo | null>(null);
	const [msg, setMsg] = useState<{
		type: "success" | "error";
		text: string;
	} | null>(null);

	useEffect(() => {
		api<AppInfo>("cmd_get_app_info")
			.then(setInfo)
			.catch((e) => setMsg({ type: "error", text: errMsg(e) }));
	}, []);

	async function openLogs() {
		try {
			await api("cmd_open_log_folder");
		} catch (e) {
			setMsg({ type: "error", text: errMsg(e) });
		}
	}

	async function copy() {
		if (!info) return;
		const text = [
			`LMS ${info.version}`,
			`OS: ${info.os}`,
			`Database: ${info.db_path}`,
			`Logs: ${info.log_dir}`,
		].join("\n");
		try {
			await navigator.clipboard.writeText(text);
			setMsg({ type: "success", text: t("settings.about.copied") });
		} catch {
			setMsg({ type: "error", text: t("settings.about.copyFailed") });
		}
	}

	return (
		<Card title={t("settings.about.title")} icon={<Info size={14} />}>
			{msg && <Notice tone={msg.type}>{msg.text}</Notice>}
			{info && (
				<table className="mini-table">
					<tbody>
						<tr>
							<th>{t("settings.about.version")}</th>
							<td dir="ltr">{info.version}</td>
						</tr>
						<tr>
							<th>{t("settings.about.system")}</th>
							<td dir="ltr">{info.os}</td>
						</tr>
						<tr>
							<th>{t("settings.about.database")}</th>
							<td className="font-mono" dir="ltr">
								{info.db_path}
							</td>
						</tr>
						<tr>
							<th>{t("settings.about.logs")}</th>
							<td className="font-mono" dir="ltr">
								{info.log_dir}
							</td>
						</tr>
					</tbody>
				</table>
			)}
			<div className="row-actions">
				<button
					type="button"
					className="action-btn"
					onClick={copy}
					disabled={!info}
				>
					{t("settings.about.copyDetails")}
				</button>
				{can("settings.write") && (
					<button type="button" className="action-btn" onClick={openLogs}>
						{t("settings.about.openLogs")}
					</button>
				)}
			</div>
		</Card>
	);
}
