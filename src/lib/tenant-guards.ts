import { redirect } from "next/navigation";
import { requireTenantUser } from "@/lib/tenant";

/**
 * For PAGES that need an approved (ACTIVE) tenant.
 * Pending/suspended tenants are sent back to /dashboard, whose layout shows the status message.
 * (Layouts and pages render in parallel, so a page must not rely on the layout to block it.)
 */
export async function requireActivePage() {
  const ctx = await requireTenantUser();
  if (ctx.tenant.status !== "ACTIVE") redirect("/dashboard");
  return ctx;
}
