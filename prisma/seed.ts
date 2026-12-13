// Creates the first PLATFORM_ADMIN (needed to approve new tenants in Feature 10).
// Run: npx prisma db seed
import { prisma } from "@/lib/prisma";
import bcrypt from "bcryptjs";


async function main() {
  const email = process.env.ADMIN_EMAIL?.toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password) throw new Error("Set ADMIN_EMAIL and ADMIN_PASSWORD");

  await prisma.user.upsert({
    where: { email },
    update: {},
    create: {
      email,
      name: "Admin",
      role: "PLATFORM_ADMIN",
      passwordHash: await bcrypt.hash(password, 12),
    },
  });
  console.log("Admin ready:", email);
}

main().finally(() => prisma.$disconnect());
