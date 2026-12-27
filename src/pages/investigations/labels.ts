import type { TKey } from "../../i18n";
import type { useT } from "../../i18n/useT";
import { AGE_GROUPS, GENDERS } from "./types";

type T = ReturnType<typeof useT>;

export function ageGroupLabel(t: T, code: string): string {
	return AGE_GROUPS.includes(code) ? t(`ageGroup.${code}` as TKey) : code;
}

export function refGenderLabel(t: T, code: string): string {
	return GENDERS.includes(code) ? t(`gender.${code}` as TKey) : code;
}
