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

function fill(text: string, params?: Record<string, string | number>): string {
	if (!params) return text;
	for (const [name, value] of Object.entries(params)) {
		text = text.replaceAll(`{${name}}`, String(value));
	}
	return text;
}

/** Look up a key and fill `{name}` placeholders. */
export function translate(
	lang: Lang,
	key: TKey,
	params?: Record<string, string | number>,
): string {
	return fill(dictionaries[lang][key] ?? dictionaries.en[key], params);
}

/** Every plural group has a "<base>.other" key; this turns those into the allowed base names. */
type PluralBase<K> = K extends `${infer B}.other` ? B : never;
export type PKey = PluralBase<TKey>;

/** "<base>.one", "<base>.two", ... chosen by the language's plural rule. `{count}` is filled in. */
export function translatePlural(
	lang: Lang,
	key: PKey,
	count: number,
	params?: Record<string, string | number>,
): string {
	const category = new Intl.PluralRules(lang).select(count);
	const dict = dictionaries[lang] as Record<string, string>;
	const text = dict[`${key}.${category}`] ?? dict[`${key}.other`];
	return fill(text, { count, ...params });
}

let currentLang: Lang = "en";
export function setCurrentLang(lang: Lang) {
	currentLang = lang;
}
export function currentLanguage(): Lang {
	return currentLang;
}

/** Locale for dates: Arabic words with Latin digits (the task's rule for numbers). */
export function uiLocale(): string {
	return currentLang === "ar" ? "ar-EG-u-nu-latn" : "en-US";
}

/** Map a stored role value to its dictionary key. */
export const ROLE_KEY: Record<string, TKey> = {
	admin: "role.admin",
	technician: "role.technician",
	receptionist: "role.receptionist",
	readonly: "role.readonly",
};
