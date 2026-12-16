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
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-fluid-h1 font-medium text-obsidian">
          Customer Directory
        </h1>
        <p className="mt-1.5 text-sm text-taupe sm:text-base">
          RA 10173 protected customer registry accessible strictly to verified
          administrators.
        </p>
      </div>

      <div className="overflow-x-auto rounded-md border border-sand bg-alabaster">
        <table className="w-full min-w-[520px] text-left text-sm sm:text-base">
          <thead className="border-b border-sand bg-champagne/60 text-xs tracking-[0.14em] text-obsidian uppercase">
            <tr>
              <th className="px-4 py-3.5 sm:px-5 sm:py-4">Client</th>
              <th className="px-4 py-3.5 sm:px-5 sm:py-4">Email</th>
              <th className="px-4 py-3.5 sm:px-5 sm:py-4">Role</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-sand/70">
            {customers.length === 0 ? (
              <tr>
                <td
                  colSpan={3}
                  className="px-5 py-10 text-center text-sm text-taupe sm:text-base"
                >
                  No registered profiles yet.
                </td>
              </tr>
            ) : (
              customers.map((c) => (
                <tr key={String(c.id)}>
                  <td className="px-4 py-3.5 font-medium text-obsidian sm:px-5 sm:py-4">
                    {String(c.full_name || "Atelier Client")}
                  </td>
                  <td className="px-4 py-3.5 text-taupe sm:px-5 sm:py-4">
                    {String(c.email)}
                  </td>
                  <td className="px-4 py-3.5 font-mono text-xs font-semibold text-gold-deep uppercase sm:px-5 sm:py-4 sm:text-sm">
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
