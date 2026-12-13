
import AdminFilters from "@/components/admin/admin-filters";
import { Button } from "@/components/admin/button";
import DataPagination from "@/components/admin/data-pagination";
import DataTable from "@/components/admin/data-table";
import { TenantStatus } from "@/generated/prisma/client";
import { requireAdmin } from "@/lib/admin";
import { getAdminTenants } from "@/lib/admin/admin-tenants";
import Link from "next/link";
import { updateTenantStatus } from "./actions";

type Props = {
  searchParams: Promise<{
    page?: string;
    search?: string;
    status?: string;
  }>;
};

export default async function TenantsPage({ searchParams }: Props) {
  await requireAdmin();

  const params = await searchParams;

  const page = Math.max(1, Number(params.page) || 1);
  const search = params.search?.trim() ?? "";

  const statuses = Object.values(TenantStatus);
  const status = statuses.includes(params.status as TenantStatus)
    ? params.status!
    : "ALL";

  const { tenants, pagination } = await getAdminTenants({
    page,
    limit: 10,
    search,
    status,
  });

  const statusStyles = {
    PENDING: "bg-yellow-500/10 text-yellow-400",
    ACTIVE: "bg-green-500/10 text-green-400",
    SUSPENDED: "bg-red-500/10 text-red-400",
  };

  const getPageUrl = (pageNumber: number) => {
    const query = new URLSearchParams();

    if (search) query.set("search", search);
    if (status !== "ALL") query.set("status", status);

    query.set("page", String(pageNumber));

    return `/admin/tenants?${query.toString()}`;
  };

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold">Tenants</h1>
        <p className="mt-1 text-sm text-zinc-400">
          Manage registered tenants
        </p>
      </div>

      {/* Search and Filter */}
      <AdminFilters
        action="/admin/tenants"
        search={search}
        searchPlaceholder="Search by name, slug or owner..."
      >
        <select
          name="status"
          defaultValue={status}
          className="rounded-lg border border-zinc-800 bg-zinc-900 px-4 py-3 text-sm outline-none"
        >
          <option value="ALL">All Statuses</option>
          <option value="PENDING">Pending</option>
          <option value="ACTIVE">Active</option>
          <option value="SUSPENDED">Suspended</option>
        </select>
      </AdminFilters>

      {/* Table */}
      <DataTable
        headers={[
          "#",
          "Name",
          "Owner",
          "Email",
          "City",
          "Status",
          "Registered",
          "Actions",
        ]}
        empty={tenants.length === 0}
        emptyMessage="No tenants found"
      >
        {tenants.map((tenant, index) => (
          <tr key={tenant.id} className="hover:bg-zinc-900/60">
            <td className="px-5 py-4 text-zinc-400">
              {(page - 1) * pagination.limit + index + 1}
            </td>

            <td className="px-5 py-4 font-medium">{tenant.name}</td>

            <td className="px-5 py-4">
              {tenant.users[0]?.name ?? "-"}
            </td>

            <td className="px-5 py-4 text-zinc-400">
              {tenant.users[0]?.email ?? "-"}
            </td>

            <td className="px-5 py-4">{tenant.city ?? "-"}</td>

            <td className="px-5 py-4">
              <span
                className={`rounded-full px-3 py-1 text-xs font-medium ${statusStyles[tenant.status]}`}
              >
                {tenant.status}
              </span>
            </td>

            <td className="px-5 py-4 text-zinc-400">
              {tenant.createdAt.toLocaleDateString("en-GB")}
            </td>

            <td className="px-5 py-4">
              <div className="flex gap-2">
                {/* نفس أزرار Actions الموجودة عندك */}
                {tenant.status === "PENDING" && (
                  <form action={updateTenantStatus}>
                    <input type="hidden" name="tenantId" value={tenant.id} />
                    <input type="hidden" name="status" value="ACTIVE" />
                    <Button variant="success">
                      Approve
                    </Button>
                  </form>
                )}

                {tenant.status === "ACTIVE" && (
                  <form action={updateTenantStatus}>
                    <input type="hidden" name="tenantId" value={tenant.id} />
                    <input type="hidden" name="status" value="SUSPENDED" />
                    <Button variant="danger">
                      Suspend
                    </Button>
                  </form>
                )}

                {tenant.status === "SUSPENDED" && (
                  <form action={updateTenantStatus}>
                    <input type="hidden" name="tenantId" value={tenant.id} />
                    <input type="hidden" name="status" value="ACTIVE" />
                    <Button variant="success">
                      Activate
                    </Button>
                  </form>
                )}
                <Link
                  href={`/admin/tenants/${tenant.id}`}
                  className="rounded-lg bg-blue-500/10 px-3 py-2 text-xs text-blue-400 hover:bg-blue-500/20"
                >
                  View Details
                </Link>
              </div>
            </td>
          </tr>
        ))}
      </DataTable>

      {/* Pagination */}
      <DataPagination
        page={page}
        total={pagination.total}
        totalPages={pagination.totalPages}
        getPageUrl={getPageUrl}
        itemName="tenants"
      />
    </div>
  );
}
