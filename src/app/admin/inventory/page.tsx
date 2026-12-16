import { Button } from "@/components/ui/button";
import { adjustInventoryAction } from "@/features/admin/actions";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export default async function AdminInventoryPage() {
  const supabase = await createServerSupabaseClient();
  const { data } = await supabase
    .from("product_variants")
    .select(
      "id, sku, title, stock_quantity, reserved_quantity, low_stock_threshold, products ( name )"
    )
    .order("stock_quantity", { ascending: true });

  const rows = (data as unknown as Array<Record<string, unknown>>) ?? [];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-fluid-h1 font-medium text-obsidian">
          Inventory Ledger &amp; Stock Control
        </h1>
        <p className="mt-1.5 text-sm text-taupe sm:text-base">
          Adjustments execute atomically via `adjust_variant_inventory` RPC and
          cannot drop stock below active checkout reservations.
        </p>
      </div>

      <div className="overflow-x-auto rounded-md border border-sand bg-alabaster">
        <table className="w-full min-w-[600px] text-left text-sm sm:text-base">
          <thead className="border-b border-sand bg-champagne/60 text-xs tracking-[0.14em] text-obsidian uppercase">
            <tr>
              <th className="px-4 py-3.5 sm:px-5 sm:py-4">SKU / Piece</th>
              <th className="px-4 py-3.5 sm:px-5 sm:py-4">On Hand</th>
              <th className="px-4 py-3.5 sm:px-5 sm:py-4">Reserved</th>
              <th className="px-4 py-3.5 sm:px-5 sm:py-4">Available</th>
              <th className="px-4 py-3.5 sm:px-5 sm:py-4">Quick Restock</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-sand/70">
            {rows.length === 0 ? (
              <tr>
                <td
                  colSpan={5}
                  className="px-5 py-10 text-center text-sm text-taupe sm:text-base"
                >
                  No variant inventory records found.
                </td>
              </tr>
            ) : (
              rows.map((v) => {
                const product = v.products as Record<string, unknown> | null;
                const stock = Number(v.stock_quantity ?? 0);
                const reserved = Number(v.reserved_quantity ?? 0);
                return (
                  <tr key={String(v.id)}>
                    <td className="px-4 py-3.5 sm:px-5 sm:py-4">
                      <p className="font-medium text-obsidian">
                        {String(product?.name ?? "Piece")} — {String(v.title)}
                      </p>
                      <p className="font-mono text-xs text-taupe">
                        {String(v.sku)}
                      </p>
                    </td>
                    <td className="price-php px-4 py-3.5 sm:px-5 sm:py-4">
                      {stock}
                    </td>
                    <td className="price-php px-4 py-3.5 text-taupe sm:px-5 sm:py-4">
                      {reserved}
                    </td>
                    <td className="price-php px-4 py-3.5 font-semibold text-obsidian sm:px-5 sm:py-4">
                      {stock - reserved}
                    </td>
                    <td className="px-4 py-3.5 sm:px-5 sm:py-4">
                      <form
                        action={adjustInventoryAction}
                        className="flex items-center gap-2"
                      >
                        <input
                          type="hidden"
                          name="variantId"
                          value={String(v.id)}
                        />
                        <input type="hidden" name="delta" value="1" />
                        <input
                          type="hidden"
                          name="notes"
                          value="Quick +1 atelier restock"
                        />
                        <Button
                          type="submit"
                          size="sm"
                          variant="outline"
                          className="border-sand"
                        >
                          +1 Stock
                        </Button>
                      </form>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
