import type { Tone } from "../../components/ui/StatusBadge";
import type { TKey } from "../../i18n";

export const STATUSES = ["unpaid", "partial", "paid"];

export const STATUS_KEY: Record<string, TKey> = {
	unpaid: "invStatus.unpaid",
	partial: "invStatus.partial",
	paid: "invStatus.paid",
	cancelled: "invStatus.cancelled",
};

export const STATUS_TONES: Record<string, Tone> = {
	unpaid: "danger",
	partial: "warning",
	paid: "success",
	cancelled: "default",
};

export const PAYMENT_METHODS: { value: string; key: TKey }[] = [
	{ value: "cash", key: "payMethod.cash" },
	{ value: "card", key: "payMethod.card" },
	{ value: "bank_transfer", key: "payMethod.bank_transfer" },
	{ value: "other", key: "payMethod.other" },
];
