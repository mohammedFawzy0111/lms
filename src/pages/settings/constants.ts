import type { TKey } from "../../i18n";

export const CURRENCIES: { value: string; labelKey: TKey }[] = [
	{ value: "USD", labelKey: "settings.currency.USD" },
	{ value: "EUR", labelKey: "settings.currency.EUR" },
	{ value: "GBP", labelKey: "settings.currency.GBP" },
	{ value: "SAR", labelKey: "settings.currency.SAR" },
	{ value: "EGP", labelKey: "settings.currency.EGP" },
];

export const DATE_FORMATS = ["YYYY-MM-DD", "DD/MM/YYYY", "MM/DD/YYYY"];

export const BACKUP_INTERVALS: { value: string; labelKey: TKey }[] = [
	{ value: "6", labelKey: "settings.backup.interval.6" },
	{ value: "12", labelKey: "settings.backup.interval.12" },
	{ value: "24", labelKey: "settings.backup.interval.24" },
	{ value: "72", labelKey: "settings.backup.interval.72" },
	{ value: "168", labelKey: "settings.backup.interval.168" },
];

export interface BackupFileInfo {
	filename: string;
	path: string;
	size: number;
}
