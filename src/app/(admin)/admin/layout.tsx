import AdminHeader from "@/components/admin/admin-header";
import AdminSidebar from "@/components/admin/admin-sidebar";
import { requireAdmin } from "@/lib/admin";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireAdmin();

  return (
    <div dir="ltr" className="min-h-screen bg-zinc-950 text-white">
      <div className="flex">
        <AdminSidebar />

        <main className="min-w-0 flex-1">
          <AdminHeader user={user} />

          <div className="p-6">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}