import { useCallback } from "react";
import { useSettingsStore } from "../stores/settingsStore";
import { normalizeLang, type TKey, translate } from "./index";

export function useT() {
  const lang = normalizeLang(useSettingsStore((s) => s.settings?.language));
  return useCallback(
    (key: TKey, params?: Record<string, string | number>) =>
      translate(lang, key, params),
    [lang],
  );
}
