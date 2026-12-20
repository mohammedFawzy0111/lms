import { invoke } from "@tauri-apps/api/core";
import { create } from "zustand";
import { api } from "../lib/api";
import { setRegional } from "../lib/format";
import { normalizeLang, setCurrentLang } from "../i18n";

interface ApiResult<T> {
  ok: boolean;
  data: T | null;
  error: string | null;
}

export interface LabSettings {
  lab_name: string;
  lab_address: string;
  lab_phone: string;
  lab_email: string;
  theme: string;
  currency: string;
  date_format: string;
  backup_dir: string;
  backup_auto: string;
  backup_interval: string;
  language: string;
}

interface SettingsState {
  settings: LabSettings | null;
  isLoading: boolean;
  load: () => Promise<void>;
  update: (key: string, value: string) => Promise<void>;
  setTheme: (theme: "dark" | "light") => void;
}

export const useSettingsStore = create<SettingsState>()((set, get) => ({
  settings: null,
  isLoading: false,

  load: async () => {
    set({ isLoading: true });
    try {
      const res = await invoke<ApiResult<LabSettings>>("cmd_get_settings");
      if (res.ok && res.data) {
        set({ settings: res.data });
        applyTheme(res.data.theme);
        applyLanguage(res.data.language);
        setRegional({
          currency: res.data.currency,
          dateFormat: res.data.date_format,
        });
      }
    } finally {
      set({ isLoading: false });
    }
  },

  update: async (key, value) => {
    await api("cmd_set_setting", { key, value });
    const prev = get().settings;
    if (prev) {
      const next = { ...prev, [key]: value };
      set({ settings: next });
      if (key === "theme") applyTheme(value);
      if (key === "currency") setRegional({ currency: value });
      if (key === "date_format") setRegional({ dateFormat: value });
      if (key === "language") applyLanguage(value);
    }
  },

  setTheme: (theme) => {
    applyTheme(theme);
    get()
      .update("theme", theme)
      .catch(() => {});
  },
}));

function applyTheme(theme: string) {
  document.documentElement.setAttribute(
    "data-theme",
    theme === "light" ? "light" : "dark",
  );
}

function applyLanguage(language: string | undefined) {
  const lang = normalizeLang(language);
  setCurrentLang(lang);
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
}

/** Changes whenever a regional setting changes; use as a React `key` so a page remounts. */
export function useRegionalKey(): string {
  return useSettingsStore((s) =>
    s.settings
      ? `${s.settings.currency}|${s.settings.date_format}|${s.settings.language}`
      : "",
  );
}
