import { useAuthStore, type User } from "../stores/authStore";

export type Role = User["role"];

// MIRRORS the role groups in src-tauri/src/auth.rs (ADMIN, FRONT_DESK, LAB, STAFF).
// If you change one side, change the other.
const ADMIN: Role[] = ["admin"];
const FRONT_DESK: Role[] = ["admin", "receptionist"];
const LAB: Role[] = ["admin", "technician"];
const STAFF: Role[] = ["admin", "technician", "receptionist"];

// Permission name -> roles allowed. Name them after what the button does.
const PERMS = {
  "users.manage": ADMIN,
  "settings.write": ADMIN,
  "backup.manage": ADMIN,
  "catalogue.edit": ADMIN, // investigations, profiles, categories, reference ranges
  "patient.write": FRONT_DESK, // create / edit
  "patient.delete": ADMIN,
  "request.create": FRONT_DESK,
  "request.delete": ADMIN,
  "request.status": STAFF, // update request / item status
  "result.write": LAB, // save + finalize
  "billing.read": FRONT_DESK,
  "billing.write": FRONT_DESK, // invoices, payments
} as const satisfies Record<string, readonly Role[]>;

export type Permission = keyof typeof PERMS;

export function can(role: Role | undefined, perm: Permission): boolean {
  return !!role && (PERMS[perm] as readonly Role[]).includes(role);
}

/** Hook version: re-renders when the role changes (validate() syncs it from the database). */
export function useCan() {
  const role = useAuthStore((s) => s.session?.user.role);
  return (perm: Permission) => can(role, perm);
}
