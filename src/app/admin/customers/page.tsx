import { requireAdmin } from "@/features/auth/guards";
import { formatPhilippineDate } from "@/lib/datetime";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export default async function AdminCustomersPage() {
  await requireAdmin();
  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase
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

      {error ? (
        <p
          role="alert"
          className="rounded-md border border-burgundy/40 bg-burgundy/5 p-4 text-sm text-burgundy"
        >
          Unable to load customer records right now. Please refresh.
        </p>
      ) : null}

      <div className="overflow-x-auto rounded-md border border-sand bg-alabaster">
        <table className="w-full min-w-[640px] text-left text-sm sm:text-base">
          <thead className="border-b border-sand bg-champagne/60 text-xs tracking-[0.14em] text-obsidian uppercase">
            <tr>
              <th className="px-4 py-3.5 sm:px-5 sm:py-4">Client</th>
              <th className="px-4 py-3.5 sm:px-5 sm:py-4">Email</th>
              <th className="px-4 py-3.5 sm:px-5 sm:py-4">Phone</th>
              <th className="px-4 py-3.5 sm:px-5 sm:py-4">Joined</th>
              <th className="px-4 py-3.5 sm:px-5 sm:py-4">Role</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-sand/70">
            {customers.length === 0 ? (
              <tr>
                <td
                  colSpan={5}
                  className="px-5 py-10 text-center text-sm text-taupe sm:text-base"
                >
                  No registered profiles yet.
                </td>
              </tr>
            ) : (
              customers.map((c) => (
                <tr key={String(c.id)}>
                  <td className="px-4 py-3.5 font-medium text-obsidian sm:px-5 sm:py-4">
                    {String(c.full_name || "KASÉRA Client")}
                  </td>
                  <td className="px-4 py-3.5 text-taupe sm:px-5 sm:py-4">
                    {String(c.email)}
                  </td>
                  <td className="px-4 py-3.5 text-taupe sm:px-5 sm:py-4">
                    {c.phone ? String(c.phone) : "—"}
                  </td>
                  <td className="px-4 py-3.5 text-xs text-taupe sm:px-5 sm:py-4">
                    {c.created_at ? formatPhilippineDate(String(c.created_at)) : "—"}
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
