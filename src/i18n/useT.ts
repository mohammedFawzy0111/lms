import { useCallback } from "react";
import { useSettingsStore } from "../stores/settingsStore";
import {
	normalizeLang,
	type TKey,
	type PKey,
	translate,
	translatePlural,
} from "./index";

export function useT() {
	const lang = normalizeLang(useSettingsStore((s) => s.settings?.language));
	return useCallback(
		(key: TKey, params?: Record<string, string | number>) =>
			translate(lang, key, params),
		[lang],
	);
}

export function useTp() {
	const lang = normalizeLang(useSettingsStore((s) => s.settings?.language));
	return useCallback(
		(key: PKey, count: number, params?: Record<string, string | number>) =>
			translatePlural(lang, key, count, params),
		[lang],
	);
}
