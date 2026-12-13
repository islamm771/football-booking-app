import { prisma } from "@/lib/prisma";

export default async function AdminPage() {
  const [tenantsCount, usersCount] = await Promise.all([
    prisma.tenant.count(),
    prisma.user.count(),
  ]);

  const pendingTenants = await prisma.tenant.count({
    where: {
      status: "PENDING",
    },
  });

  const stats = [
    { title: "Total Tenants", value: tenantsCount },
    { title: "Total Users", value: usersCount },
    { title: "Pending Tenants", value: pendingTenants },
  ];

  return (
    <div>
      <h2 className="mb-6 text-2xl font-bold">
        Overview
      </h2>

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {stats.map((stat) => (
          <div
            key={stat.title}
            className="rounded-xl border border-zinc-800 bg-zinc-900 p-6"
          >
            <p className="text-sm text-zinc-400">
              {stat.title}
            </p>

            <p className="mt-3 text-3xl font-bold">
              {stat.value}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}