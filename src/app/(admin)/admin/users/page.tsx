
import AdminFilters from "@/components/admin/admin-filters";
import DataPagination from "@/components/admin/data-pagination";
import DataTable from "@/components/admin/data-table";
import { getAdminUsers } from "@/lib/admin/admin-users";

type UsersPageProps = {
  searchParams: Promise<{
    page?: string;
    search?: string;
    role?: string;
  }>;
};

const roleLabels: Record<string, string> = {
  PLATFORM_ADMIN: "Platform Admin",
  OWNER: "Owner",
  STAFF: "Staff",
};

export default async function UsersPage({
  searchParams,
}: UsersPageProps) {
  const params = await searchParams;

  const page = Math.max(1, Number(params.page) || 1);
  const search = params.search?.trim() ?? "";
  const role = params.role ?? "ALL";

  const { users, pagination } = await getAdminUsers({
    page,
    limit: 10,
    search,
    role,
  });

  function getPageUrl(pageNumber: number) {
    const query = new URLSearchParams();

    if (search) query.set("search", search);
    if (role !== "ALL") query.set("role", role);
    query.set("page", String(pageNumber));

    return `/admin/users?${query.toString()}`;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Users</h1>
        <p className="mt-1 text-sm text-zinc-400">
          Manage all users across your platform.
        </p>
      </div>

      {/* Filters */}
      <AdminFilters
        action="/admin/users"
        search={search}
        searchPlaceholder="Search by name, email or tenant..."
      >
        <select
          name="role"
          defaultValue={role}
          className="rounded-lg border border-zinc-800 bg-zinc-900 px-4 py-3 text-sm outline-none"
        >
          <option value="ALL">All Roles</option>
          <option value="PLATFORM_ADMIN">Platform Admin</option>
          <option value="OWNER">Owner</option>
          <option value="STAFF">Staff</option>
        </select>
      </AdminFilters>

      {/* Table */}
      <DataTable
        headers={[
          "#",
          "User",
          "Email",
          "Role",
          "City",
          "Tenant",
          "Status",
        ]}
        empty={users.length === 0}
        emptyMessage="No users found"
      >
        {users.map((user, index) => (
          <tr key={user.id} className="hover:bg-zinc-800/40">
            <td className="px-5 py-4 text-zinc-500">
              {(pagination.page - 1) * pagination.limit + index + 1}
            </td>

            <td className="px-5 py-4 font-medium text-white">
              {user.name}
            </td>

            <td className="px-5 py-4 text-zinc-400">
              {user.email}
            </td>

            <td className="px-5 py-4">
              <span className="rounded-md bg-zinc-800 px-2 py-1 text-xs text-zinc-300">
                {roleLabels[user.role] ?? user.role}
              </span>
            </td>

            <td className="px-5 py-4 text-zinc-400">
              {user.tenant?.name ?? "—"}
            </td>

            <td className="px-5 py-4">
              <span
                className={
                  user.isActive
                    ? "rounded-md bg-green-500/10 px-2 py-1 text-xs text-green-400"
                    : "rounded-md bg-red-500/10 px-2 py-1 text-xs text-red-400"
                }
              >
                {user.isActive ? "Active" : "Inactive"}
              </span>
            </td>

            <td className="px-5 py-4 text-zinc-400">
              {user.createdAt.toLocaleDateString("en-GB")}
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
