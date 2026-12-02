import type { ReactElement } from "react";
import { Navigate } from "react-router-dom";
import { can, type Permission } from "../lib/permissions";
import { useAuthStore } from "../stores/authStore";

/**
 * Route guard, for the UX only: the backend refuses the calls anyway.
 * Redirects to the dashboard; Shell shows a short "no access" message.
 */
export default function RequirePerm({
  perm,
  children,
}: {
  perm: Permission;
  children: ReactElement;
}) {
  const role = useAuthStore((s) => s.session?.user.role);
  if (!can(role, perm)) return <Navigate to="/" replace state={{ denied: true }} />;
  return children;
}
