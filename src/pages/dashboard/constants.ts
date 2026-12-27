import { type TKey, translate, currentLanguage } from "../../i18n";

/** audit_log.action -> a phrase that follows the person's name ("Sara <phrase>"). */
export const ACTION_KEYS: Record<string, TKey> = {
	login: "activity.login",
	logout: "activity.logout",
	password_changed: "activity.password_changed",
	user_created: "activity.user_created",
	user_activated: "activity.user_activated",
	user_deactivated: "activity.user_deactivated",
	patient_created: "activity.patient_created",
	patient_updated: "activity.patient_updated",
	patient_deleted: "activity.patient_deleted",
	request_created: "activity.request_created",
	request_deleted: "activity.request_deleted",
	request_status_changed: "activity.request_status_changed",
	request_item_status_changed: "activity.request_item_status_changed",
	results_finalized: "activity.results_finalized",
	investigation_created: "activity.investigation_created",
	investigation_updated: "activity.investigation_updated",
	investigation_deleted: "activity.investigation_deleted",
	profile_created: "activity.profile_created",
	profile_updated: "activity.profile_updated",
	profile_deleted: "activity.profile_deleted",
	invoice_created: "activity.invoice_created",
	invoice_adjusted: "activity.invoice_adjusted",
	payment_recorded: "activity.payment_recorded",
	investigation_enabled: "activity.investigation_enabled",
	investigation_disabled: "activity.investigation_disabled",
	profile_enabled: "activity.profile_enabled",
	profile_disabled: "activity.profile_disabled",
};

export function describeAction(action: string): string {
	const key = ACTION_KEYS[action];
	return key ? translate(currentLanguage(), key) : action.replace(/_/g, " ");
}

/** Pending rows requested from the backend (one per test). */
export const PENDING_FETCH_LIMIT = 60;
export const QUEUE_VISIBLE = 8;
export const ACTIVITY_LIMIT = 12;
