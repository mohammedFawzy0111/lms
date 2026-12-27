# Arabic as an app language (UI translation and RTL layout)

- STATUS: OPEN
- PRIORITY: 47
- TAGS: i18n,ux,feature

Let the user switch the whole app between English and Arabic. Names and search already work in Arabic (task 60); this is about the interface itself: labels, buttons, messages, and a right-to-left layout.

Size: roughly 70 component files, ~150 label/placeholder/title attributes, ~80 text nodes, ~28 physical left/right CSS rules, 5 directional icon uses, ~53 English error strings in the Rust backend. Do it in phases and ship each phase separately.

Phase 1: mechanism and setting

1. Add a tiny i18n layer instead of a library: `src/i18n/en.json`, `src/i18n/ar.json`, a `useT()` hook that reads the language from a zustand store and supports `{name}` parameters and a simple plural form. Typed keys so a missing key fails `tsc`.
2. Store the language in `lab_settings` (new key `language`, default `en`; adds a seed row, so it goes in before the schema freeze, task 55). Language select in the Regional card, admin only like the other lab settings.
3. Apply it to `<html lang dir>` and remount the Shell on change (same trick as `useRegionalKey`) so it switches live without a restart.

Phase 2: extract strings, page by page 4. Move every visible string to the dictionaries: shell and nav, login, dashboard, patients, requests, results, billing, investigations, users, settings (including About and Backup), modals, empty states, confirm dialogs (task 50 first, so there is only one place to translate), print preview toolbar. 5. Backend errors: the Rust side returns English text that the UI shows as-is. Either return stable error codes (plus params) and translate in `errMsg()`, or at least map the common ones: wrong login, session expired, no permission, must change password, validation errors. Decide which before starting. 6. Numbers and dates: keep Latin digits by default. `Intl` with `ar-EG` produces Arabic-Indic digits, so use the `-u-nu-latn` extension in `format.ts` unless we add an explicit option.

NOTICE: keep backend error strings in sync with src/i18n/error.ts

# Decisions

- Result values, flags and report interpretations stay English.
- Test names and codes are lab data and stay as entered.
- The printed report isn't translated, and only the print window toolbar is.
  Only the common backend errors are translated.

Phase 3: RTL layout 7. Replace physical CSS with logical properties (`margin-inline-start`, `padding-inline-end`, `inset-inline-start`, `text-align: start`) in the ~28 places found by grepping for left/right. 8. Mirror directional icons (chevrons, arrows, the collapse toggle). Check the sidebar, the custom title bar (keep the OS window controls where they are), tables, modals, the search dropdown, toasts and the dashboard cards in RTL.

Phase 4: printed reports (separate decision) 9. The report is its own surface. Translating it needs Arabic test names: an `investigations.name_ar` column (and `name_ar` in `seed/investigations.csv`), which is a schema change and must land before the schema freeze. Decide whether reports follow the UI language or have their own setting. Units and reference ranges stay Latin.

Done when: every page works in both languages and in RTL with no clipped or mirrored-wrongly elements, switching language needs no restart, and an Arabic speaker from the lab has read the dictionary (medical terms especially). Do not ship machine translation unreviewed.
