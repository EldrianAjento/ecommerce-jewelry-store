import { Button } from "@/components/ui/button";
import { toggleProductFlagAction } from "@/features/admin/actions";
import { formatPhpFromCentavos } from "@/lib/money";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export default async function AdminProductsPage() {
  const supabase = await createServerSupabaseClient();
  const { data } = await supabase
    .from("products")
    .select("id, name, sku_prefix, base_price_centavos, status, is_bestseller, is_new_arrival, is_vto_enabled")
    .order("created_at", { ascending: false });

  const products = (data as unknown as Array<Record<string, unknown>>) ?? [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-[46px] leading-[1.12] font-medium text-obsidian sm:text-[52px]">
          Product Catalog Management
        </h1>
        <p className="mt-2 text-[19px] text-taupe">
          Manage Best Seller and New Arrival merchandising flags; every update is recorded in `admin_audit_logs`.
        </p>
      </div>

      <div className="overflow-x-auto rounded-md border border-sand bg-alabaster">
        <table className="w-full min-w-[680px] text-left text-[18px]">
          <thead className="border-b border-sand bg-champagne/60 text-[16px] tracking-[0.14em] text-obsidian uppercase">
            <tr>
              <th className="px-5 py-4">Product</th>
              <th className="px-5 py-4">Price</th>
              <th className="px-5 py-4">Status</th>
              <th className="px-5 py-4">Best Seller</th>
              <th className="px-5 py-4">New Arrival</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-sand/70">
            {products.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-5 py-10 text-center text-[19px] text-taupe">
                  No products in Supabase yet. Apply `supabase/migrations/` and seed your catalog.
                </td>
              </tr>
            ) : (
              products.map((p) => (
                <tr key={String(p.id)}>
                  <td className="px-5 py-4">
                    <p className="font-medium text-obsidian">{String(p.name)}</p>
                    <p className="font-mono text-[16.5px] text-taupe">{String(p.sku_prefix)}</p>
                  </td>
                  <td className="price-php px-5 py-4 font-medium text-obsidian">
                    {formatPhpFromCentavos(Number(p.base_price_centavos))}
                  </td>
                  <td className="px-5 py-4 text-[17px] text-taupe uppercase">{String(p.status)}</td>
                  <td className="px-5 py-4">
                    <form action={toggleProductFlagAction}>
                      <input type="hidden" name="productId" value={String(p.id)} />
                      <input type="hidden" name="field" value="is_bestseller" />
                      <input
                        type="hidden"
                        name="value"
                        value={String(!Boolean(p.is_bestseller))}
                      />
                      <Button type="submit" size="sm" variant="outline" className="border-sand">
                        {p.is_bestseller ? "Yes" : "No"}
                      </Button>
                    </form>
                  </td>
                  <td className="px-5 py-4">
                    <form action={toggleProductFlagAction}>
                      <input type="hidden" name="productId" value={String(p.id)} />
                      <input type="hidden" name="field" value="is_new_arrival" />
                      <input
                        type="hidden"
                        name="value"
                        value={String(!Boolean(p.is_new_arrival))}
                      />
                      <Button type="submit" size="sm" variant="outline" className="border-sand">
                        {p.is_new_arrival ? "Yes" : "No"}
                      </Button>
                    </form>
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
