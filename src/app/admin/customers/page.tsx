import { createServerSupabaseClient } from "@/lib/supabase/server";

export default async function AdminCustomersPage() {
  const supabase = await createServerSupabaseClient();
  const { data } = await supabase
    .from("profiles")
    .select("id, full_name, email, phone, role, created_at")
    .order("created_at", { ascending: false })
    .limit(50);

  const customers = (data as unknown as Array<Record<string, unknown>>) ?? [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-[46px] leading-[1.12] font-medium text-obsidian sm:text-[52px]">
          Customer Directory
        </h1>
        <p className="mt-2 text-[19px] text-taupe">
          RA 10173 protected customer registry accessible strictly to verified administrators.
        </p>
      </div>

      <div className="overflow-x-auto rounded-md border border-sand bg-alabaster">
        <table className="w-full min-w-[580px] text-left text-[18px]">
          <thead className="border-b border-sand bg-champagne/60 text-[16px] tracking-[0.14em] text-obsidian uppercase">
            <tr>
              <th className="px-5 py-4">Client</th>
              <th className="px-5 py-4">Email</th>
              <th className="px-5 py-4">Role</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-sand/70">
            {customers.length === 0 ? (
              <tr>
                <td colSpan={3} className="px-5 py-10 text-center text-[19px] text-taupe">
                  No registered profiles yet.
                </td>
              </tr>
            ) : (
              customers.map((c) => (
                <tr key={String(c.id)}>
                  <td className="px-5 py-4 font-medium text-obsidian">
                    {String(c.full_name || "Atelier Client")}
                  </td>
                  <td className="px-5 py-4 text-taupe">{String(c.email)}</td>
                  <td className="px-5 py-4 font-mono text-[17px] font-semibold text-gold-deep uppercase">
                    {String(c.role)}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
