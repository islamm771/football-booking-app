import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "./auth";

/**
 * Returns the logged-in tenant user, or redirects.
 * Always take tenantId from here (the session) — never from the URL or form data —
 * and put it in every query's `where`.
 */
export async function requireTenantUser() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/login");

  const { id, role, tenantId } = session.user;
  if (role === "PLATFORM_ADMIN") redirect("/admin"); // Feature 10
  if (!tenantId) redirect("/login");

  const [user, tenant] = await Promise.all([
  prisma.user.findUnique({ where: { id }, select: { isActive: true } }),
  prisma.tenant.findUnique({ where: { id: tenantId } }),
]);
  if (!user?.isActive || !tenant) redirect("/login");

  return { userId: id, role, tenantId, tenant };
}

/** For actions that change data: requires an ACTIVE (approved) tenant. */
export async function requireActiveTenantUser() {
  const ctx = await requireTenantUser();
  if (ctx.tenant.status !== "ACTIVE") {
    throw new Error("المنشأة غير مفعّلة بعد");
  }
  return ctx;
}

/** For OWNER-only actions (settings, staff, pricing...). */
export async function requireOwner() {
  const ctx = await requireActiveTenantUser();
  if (ctx.role !== "OWNER") throw new Error("غير مصرح");
  return ctx;
}
