import "server-only";
import { requireAdmin } from "@/features/auth/guards";
import { PHILIPPINE_TIMEZONE } from "@/lib/datetime";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export interface AdminOverviewMetrics {
  totalSalesCentavos: number;
  totalOrders: number;
  paidOrdersCount: number;
  totalCustomers: number;
  lowStockCount: number;
  queryError: string | null;
  recentOrders: Array<{
    id: string;
    orderNumber: string;
    status: string;
    paymentStatus: string;
    totalCentavos: number;
    createdAt: string;
  }>;
  lowStockVariants: Array<{
    id: string;
    sku: string;
    title: string;
    productName: string;
    stockQuantity: number;
    reservedQuantity: number;
    lowStockThreshold: number;
  }>;
  monthlyRevenue: Array<{ month: string; revenuePhp: number; orders: number }>;
}

function getPhilippineMonthKey(date: Date): { key: string; label: string } {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: PHILIPPINE_TIMEZONE,
    year: "numeric",
    month: "2-digit",
  }).formatToParts(date);

  const year = parts.find((p) => p.type === "year")?.value ?? "0000";
  const month = parts.find((p) => p.type === "month")?.value ?? "01";
  const label = date.toLocaleDateString("en-PH", {
    month: "short",
    year: "2-digit",
    timeZone: PHILIPPINE_TIMEZONE,
  });

  return { key: `${year}-${month}`, label };
}

export async function getAdminOverviewMetrics(): Promise<AdminOverviewMetrics> {
  await requireAdmin();
  const supabase = await createServerSupabaseClient();

  const [
    totalOrdersRes,
    recentOrdersRes,
    paidOrdersRes,
    customersRes,
    variantsRes,
  ] = await Promise.all([
    supabase.from("orders").select("id", { count: "exact", head: true }),
    supabase
      .from("orders")
      .select("id, order_number, status, payment_status, total_centavos, created_at")
      .order("created_at", { ascending: false })
      .limit(10),
    supabase
      .from("orders")
      .select("total_centavos, created_at")
      .eq("payment_status", "paid")
      .order("created_at", { ascending: true }),
    supabase
      .from("profiles")
      .select("id", { count: "exact", head: true })
      .eq("role", "customer"),
    supabase
      .from("product_variants")
      .select(
        "id, sku, title, stock_quantity, reserved_quantity, low_stock_threshold, products ( name )"
      )
      .eq("is_active", true)
      .order("stock_quantity", { ascending: true }),
  ]);

  const firstError =
    totalOrdersRes.error ??
    recentOrdersRes.error ??
    paidOrdersRes.error ??
    customersRes.error ??
    variantsRes.error;

  const recentRows =
    (recentOrdersRes.data as unknown as Array<Record<string, unknown>>) ?? [];
  const paidRows =
    (paidOrdersRes.data as unknown as Array<Record<string, unknown>>) ?? [];
  const variantRows =
    (variantsRes.data as unknown as Array<Record<string, unknown>>) ?? [];

  const totalSalesCentavos = paidRows.reduce(
    (sum, o) => sum + Number(o.total_centavos ?? 0),
    0
  );

  const lowStockVariants = variantRows
    .map((v) => {
      const product = v.products as Record<string, unknown> | null;
      return {
        id: String(v.id),
        sku: String(v.sku),
        title: String(v.title),
        productName: String(product?.name ?? "Jewelry Piece"),
        stockQuantity: Number(v.stock_quantity ?? 0),
        reservedQuantity: Number(v.reserved_quantity ?? 0),
        lowStockThreshold: Number(v.low_stock_threshold ?? 3),
      };
    })
    .filter((v) => v.stockQuantity - v.reservedQuantity <= v.lowStockThreshold)
    .sort(
      (a, b) =>
        a.stockQuantity - a.reservedQuantity - (b.stockQuantity - b.reservedQuantity)
    );

  const monthBuckets = new Map<
    string,
    { label: string; revenuePhp: number; orders: number }
  >();
  for (const row of paidRows) {
    const d = new Date(String(row.created_at ?? new Date().toISOString()));
    if (Number.isNaN(d.getTime())) continue;
    const { key, label } = getPhilippineMonthKey(d);
    const prev = monthBuckets.get(key) ?? { label, revenuePhp: 0, orders: 0 };
    monthBuckets.set(key, {
      label: prev.label,
      revenuePhp:
        prev.revenuePhp + Math.round(Number(row.total_centavos ?? 0) / 100),
      orders: prev.orders + 1,
    });
  }

  const monthlyRevenue = Array.from(monthBuckets.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([, v]) => ({
      month: v.label,
      revenuePhp: v.revenuePhp,
      orders: v.orders,
    }));

  return {
    totalSalesCentavos,
    totalOrders: totalOrdersRes.count ?? recentRows.length,
    paidOrdersCount: paidRows.length,
    totalCustomers: customersRes.count ?? 0,
    lowStockCount: lowStockVariants.length,
    queryError: firstError
      ? "Some dashboard metrics could not be loaded from Supabase. Please refresh."
      : null,
    recentOrders: recentRows.map((o) => ({
      id: String(o.id),
      orderNumber: String(o.order_number),
      status: String(o.status),
      paymentStatus: String(o.payment_status),
      totalCentavos: Number(o.total_centavos ?? 0),
      createdAt: String(o.created_at ?? ""),
    })),
    lowStockVariants,
    monthlyRevenue,
  };
}
