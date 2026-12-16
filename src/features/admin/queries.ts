import "server-only";
import { PHILIPPINE_TIMEZONE } from "@/lib/datetime";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export interface AdminOverviewMetrics {
  totalSalesCentavos: number;
  totalOrders: number;
  totalCustomers: number;
  lowStockCount: number;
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

export async function getAdminOverviewMetrics(): Promise<AdminOverviewMetrics> {
  const supabase = await createServerSupabaseClient();

  const [ordersRes, customersRes, variantsRes] = await Promise.all([
    supabase
      .from("orders")
      .select("id, order_number, status, payment_status, total_centavos, created_at")
      .order("created_at", { ascending: false })
      .limit(100),
    supabase
      .from("profiles")
      .select("id", { count: "exact", head: true })
      .eq("role", "customer"),
    supabase
      .from("product_variants")
      .select(
        "id, sku, title, stock_quantity, reserved_quantity, low_stock_threshold, products ( name )"
      )
      .order("stock_quantity", { ascending: true })
      .limit(50),
  ]);

  const orderRows =
    (ordersRes.data as unknown as Array<Record<string, unknown>>) ?? [];
  const variantRows =
    (variantsRes.data as unknown as Array<Record<string, unknown>>) ?? [];

  const paidOrders = orderRows.filter((o) => o.payment_status === "paid");
  const totalSalesCentavos = paidOrders.reduce(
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
    .filter((v) => v.stockQuantity - v.reservedQuantity <= v.lowStockThreshold);

  const monthBuckets = new Map<string, { revenuePhp: number; orders: number }>();
  for (const row of paidOrders) {
    const d = new Date(String(row.created_at ?? new Date().toISOString()));
    const label = d.toLocaleDateString("en-PH", {
      month: "short",
      year: "2-digit",
      timeZone: PHILIPPINE_TIMEZONE,
    });
    const prev = monthBuckets.get(label) ?? { revenuePhp: 0, orders: 0 };
    monthBuckets.set(label, {
      revenuePhp: prev.revenuePhp + Math.round(Number(row.total_centavos ?? 0) / 100),
      orders: prev.orders + 1,
    });
  }

  return {
    totalSalesCentavos,
    totalOrders: orderRows.length,
    totalCustomers: customersRes.count ?? 0,
    lowStockCount: lowStockVariants.length,
    recentOrders: orderRows.slice(0, 10).map((o) => ({
      id: String(o.id),
      orderNumber: String(o.order_number),
      status: String(o.status),
      paymentStatus: String(o.payment_status),
      totalCentavos: Number(o.total_centavos ?? 0),
      createdAt: String(o.created_at ?? ""),
    })),
    lowStockVariants,
    monthlyRevenue: Array.from(monthBuckets.entries()).map(([month, v]) => ({
      month,
      ...v,
    })),
  };
}
