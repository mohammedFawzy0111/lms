import { Activity } from "lucide-react";
import { Card } from "../../components/ui/Card";
import { timeAgo } from "../../lib/format";
import { describeAction } from "./constants";
import type { RecentActivityEntry } from "./types";
import { useT } from "../../i18n/useT";

export function ActivityFeed({
	entries,
	loading,
}: {
	entries: RecentActivityEntry[];
	loading: boolean;
}) {
	const t = useT();
	return (
		<Card title={t("dashboard.activity.title")} icon={<Activity size={14} />}>
			{loading ? (
				<p className="dash-empty">{t("common.loading")}</p>
			) : entries.length === 0 ? (
				<p className="dash-empty">{t("dashboard.activity.empty")}</p>
			) : (
				<ul className="feed">
					{entries.map((a, i) => (
						<li key={i} className="feed__row">
							<span>
								<strong>{a.username ?? t("dashboard.activity.system")}</strong>{" "}
								{describeAction(a.action)}
							</span>
							<time className="feed__time">{timeAgo(a.created_at)}</time>
						</li>
					))}
				</ul>
			)}
		</Card>
	);
}
