import type { Tone } from "../../components/ui/StatusBadge";
import { type TKey } from "../../i18n";

export const STATUSES = [
	"pending",
	"sample_collected",
	"in_progress",
	"completed",
	"delivered",
	"cancelled",
];

export const STATUS_KEY: Record<string, TKey> = {
	pending: "reqStatus.pending",
	sample_collected: "reqStatus.sample_collected",
	in_progress: "reqStatus.in_progress",
	completed: "reqStatus.completed",
	delivered: "reqStatus.delivered",
	cancelled: "reqStatus.cancelled",
};

export const STATUS_TONES: Record<string, Tone> = {
	pending: "default",
	sample_collected: "info",
	in_progress: "warning",
	completed: "success",
	delivered: "success",
	cancelled: "danger",
};
