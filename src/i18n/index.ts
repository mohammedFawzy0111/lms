import arJson from "./ar.json";
import en from "./en.json";

export type TKey = keyof typeof en;
export type Lang = "en" | "ar";

// a missing key in ar.json is a compile error here
const ar: Record<TKey, string> = arJson;
const dictionaries: Record<Lang, Record<TKey, string>> = { en, ar };

export function normalizeLang(value: string | undefined | null): Lang {
  return value === "ar" ? "ar" : "en";
}

/** Look up a key and fill `{name}` placeholders. */
export function translate(
  lang: Lang,
  key: TKey,
  params?: Record<string, string | number>,
): string {
  let text = dictionaries[lang][key] ?? dictionaries.en[key];
  if (params) {
    for (const [name, value] of Object.entries(params)) {
      text = text.replaceAll(`{${name}}`, String(value));
    }
  }

  return text;
}

let currentLang: Lang = "en";
export function setCurrentLang(lang: Lang) {
  currentLang = lang;
}
export function currentLanguage(): Lang {
  return currentLang;
}

/** Map a stored role value to its dictionary key. */
export const ROLE_KEY: Record<string, TKey> = {
  admin: "role.admin",
  technician: "role.technician",
  receptionist: "role.receptionist",
  readonly: "role.readonly",
};
