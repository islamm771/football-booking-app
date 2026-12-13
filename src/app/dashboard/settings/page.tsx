import SettingsForm from "@/components/dashboard/settings-form";
import { requireTenantUser } from "@/lib/tenant";

export default async function SettingsPage() {
  const { tenant, role } = await requireTenantUser();

  return (
    <section className="space-y-6">
      <div>
        <h2 className="text-2xl font-black">الإعدادات</h2>
        <p className="mt-2 text-sm text-zinc-400">
          بيانات المنشأة وأرقام استلام المقدم.
        </p>
      </div>

      <div className="rounded-2xl border border-white/10 bg-[#111b15] p-6 sm:p-8">
        <SettingsForm
          readOnly={role !== "OWNER"}
          defaults={{
            address: tenant.address,
            city: tenant.city,
            phone: tenant.phone,
            instapayNumber: tenant.instapayNumber,
            vodafoneCashNumber: tenant.vodafoneCashNumber,
            orangeCashNumber: tenant.orangeCashNumber,
          }}
        />
      </div>
    </section>
  );
}