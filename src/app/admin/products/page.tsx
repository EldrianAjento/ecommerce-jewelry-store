import { ProductFlagToggleForm } from "@/components/admin/AdminRowControls";
import { requireAdmin } from "@/features/auth/guards";
import { formatPhpFromCentavos } from "@/lib/money";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export default async function AdminProductsPage() {
  await requireAdmin();
  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase
    .from("products")
    .select(
      "id, name, sku_prefix, base_price_centavos, status, is_bestseller, is_new_arrival, is_vto_enabled"
    )
    .order("created_at", { ascending: false });

  const products = (data as unknown as Array<Record<string, unknown>>) ?? [];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-fluid-h1 font-medium text-obsidian">
          Product Catalog Management
        </h1>
        <p className="mt-1.5 text-sm text-taupe sm:text-base">
          Manage Best Seller and New Arrival merchandising flags; every update
          is recorded in the admin audit log.
        </p>
      </div>

      {error ? (
        <p
          role="alert"
          className="rounded-md border border-burgundy/40 bg-burgundy/5 p-4 text-sm text-burgundy"
        >
          Unable to load products from Supabase right now. Please refresh.
        </p>
      ) : null}

      <div className="overflow-x-auto rounded-md border border-sand bg-alabaster">
        <table className="w-full min-w-[660px] text-left text-sm sm:text-base">
          <thead className="border-b border-sand bg-champagne/60 text-xs tracking-[0.14em] text-obsidian uppercase">
            <tr>
              <th className="px-4 py-3.5 sm:px-5 sm:py-4">Product</th>
              <th className="px-4 py-3.5 sm:px-5 sm:py-4">Price</th>
              <th className="px-4 py-3.5 sm:px-5 sm:py-4">Status</th>
              <th className="px-4 py-3.5 sm:px-5 sm:py-4">Try-On</th>
              <th className="px-4 py-3.5 sm:px-5 sm:py-4">Best Seller</th>
              <th className="px-4 py-3.5 sm:px-5 sm:py-4">New Arrival</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-sand/70">
            {products.length === 0 ? (
              <tr>
                <td
                  colSpan={6}
                  className="px-5 py-10 text-center text-sm text-taupe sm:text-base"
                >
                  No products in Supabase yet. Apply migrations and seed your
                  catalog.
                </td>
              </tr>
            ) : (
              products.map((p) => (
                <tr key={String(p.id)}>
                  <td className="px-4 py-3.5 sm:px-5 sm:py-4">
                    <p className="font-medium text-obsidian">
                      {String(p.name)}
                    </p>
                    <p className="font-mono text-xs text-taupe">
                      {String(p.sku_prefix)}
                    </p>
                  </td>
                  <td className="price-php px-4 py-3.5 font-medium text-obsidian sm:px-5 sm:py-4">
                    {formatPhpFromCentavos(Number(p.base_price_centavos))}
                  </td>
                  <td className="px-4 py-3.5 text-xs text-taupe uppercase sm:px-5 sm:py-4 sm:text-sm">
                    {String(p.status)}
                  </td>
                  <td className="px-4 py-3.5 text-xs text-taupe sm:px-5 sm:py-4">
                    {p.is_vto_enabled ? "Enabled" : "—"}
                  </td>
                  <td className="px-4 py-3.5 sm:px-5 sm:py-4">
                    <ProductFlagToggleForm
                      productId={String(p.id)}
                      field="is_bestseller"
                      currentValue={Boolean(p.is_bestseller)}
                    />
                  </td>
                  <td className="px-4 py-3.5 sm:px-5 sm:py-4">
                    <ProductFlagToggleForm
                      productId={String(p.id)}
                      field="is_new_arrival"
                      currentValue={Boolean(p.is_new_arrival)}
                    />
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
