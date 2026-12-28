import { ChevronRight, ClipboardList } from "lucide-react";
import { Card } from "../../components/ui/Card";
import { StatusBadge } from "../../components/ui/StatusBadge";
import { QUEUE_VISIBLE } from "./constants";
import type { QueueItem } from "./types";
import { useT, useTp } from "../../i18n/useT";

interface Props {
	items: QueueItem[];
	loading: boolean;
	onOpen: (requestId: string) => void;
	onViewAll: () => void;
}

function testSummary(tests: string[], t: ReturnType<typeof useT>): string {
	const shown = tests.slice(0, 2).join(", ");
	return t("dashboard.queue.moreTests", {
		names: shown,
		count: tests.length - 2,
	});
}

export function WorkQueue({ items, loading, onOpen, onViewAll }: Props) {
	const t = useT();
	const tp = useTp();
	const visible = items.slice(0, QUEUE_VISIBLE);
	const hidden = items.length - visible.length;

	return (
		<Card
			title={t("dashboard.queue.title")}
			icon={<ClipboardList size={14} />}
			action={
				<button className="link-btn" onClick={onViewAll}>
					{t("dashboard.queue.all")}
				</button>
			}
		>
			{loading ? (
				<p className="dash-empty">{t("common.loading")}</p>
			) : visible.length === 0 ? (
				<div className="dash-empty">
					<p>{t("dashboard.queue.empty")}</p>
					<button className="action-btn" onClick={onViewAll}>
						{t("dashboard.queue.goTo")}
					</button>
				</div>
			) : (
				<ul className="queue">
					{visible.map((q) => (
						<li key={q.request_id}>
							<button
								className={`queue__row${q.urgent ? " queue__row--urgent" : ""}`}
								onClick={() => onOpen(q.request_id)}
							>
								<span className="queue__who">
									<span className="queue__name" dir="auto">
										{q.patient_name}
									</span>
									<span className="cell-id">{q.request_no}</span>
								</span>
								<span className="queue__tests">{testSummary(q.tests, t)}</span>
								{q.urgent && (
									<StatusBadge tone="danger">{t("common.urgent")}</StatusBadge>
								)}
								<ChevronRight
									size={14}
									className="queue__go icon-flip"
									aria-hidden
								/>
							</button>
						</li>
					))}
					{hidden > 0 && (
						<li className="queue__more">
							{tp("dashboard.queue.moreRequests", hidden)}{" "}
							<button className="link-btn" onClick={onViewAll}>
								{t("dashboard.queue.seeAll")}
							</button>
						</li>
					)}
				</ul>
			)}
		</Card>
	);
}
