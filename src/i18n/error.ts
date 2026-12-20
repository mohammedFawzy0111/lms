import { currentLanguage, ROLE_KEY, type TKey, translate } from "./index";

/** Backend message -> dictionary key. Keep in sync with src-tauri/src/auth.rs. */
const EXACT: Record<string, TKey> = {
  "Invalid username or password": "error.invalidLogin",
  "Account is disabled": "error.accountDisabled",
  "Session expired, please log in again": "error.sessionExpired",
  "You must change your password before continuing.":
    "error.mustChangePassword",
  "Only an Administrator can do this": "error.adminOnly",
  "That password is too common": "error.passwordTooCommon",
  "current password is incorrect": "error.currentPasswordWrong",
  "The new password must be different from the current one":
    "error.passwordSame",
  "username already exists": "error.usernameTaken",
  "You can't disable your own account": "error.cannotDisableSelf",
  "Login failed": "error.loginFailed",
  "Request failed": "error.requestFailed",
};

/** Messages that carry a value; the capture group is passed as `param`. */
const PATTERNS: { re: RegExp; key: TKey; param: string }[] = [
  {
    re: /^Password must be at least (\d+) characters$/,
    key: "error.passwordTooShort",
    param: "min",
  },
  {
    re: /^Your role \((.+)\) is not allowed to do this\.$/,
    key: "error.roleNotAllowed",
    param: "role",
  },
];

/** Translate a backend error message. Unknown messages are returned unchanged. */
export function translateError(message: string): string {
  const lang = currentLanguage();
  const key = EXACT[message];
  if (key) return translate(lang, key);
  for (const p of PATTERNS) {
    const m = message.match(p.re);
    if (!m) continue;
    let value = m[1];
    if (p.param === "role" && ROLE_KEY[value])
      value = translate(lang, ROLE_KEY[value]);
    return translate(lang, p.key, { [p.param]: value });
  }
  return message;
}
