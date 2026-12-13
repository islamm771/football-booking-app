import { authOptions } from "@/lib/auth";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { prisma } from "./prisma";

export async function requireAdmin() {
  const session = await getServerSession(authOptions);

  if (!session?.user) {
    redirect("/login?callbackUrl=/admin");
  }

  if (session.user.role !== "PLATFORM_ADMIN") {
    redirect("/dashboard");
  }

  const dbUser = await prisma.user.findUnique({
  where: { id: session.user.id },
  select: { isActive: true, role: true },
  });

  if (!dbUser?.isActive || dbUser.role !== "PLATFORM_ADMIN") redirect("/login");

  return session.user;
}