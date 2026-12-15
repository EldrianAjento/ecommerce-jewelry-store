import { AlertTriangle, Banknote, Package, Users } from "lucide-react";
import { RevenueChart } from "@/components/admin/RevenueChart";
import { getAdminOverviewMetrics } from "@/features/admin/queries";
import { formatPhpFromCentavos } from "@/lib/money";

export default async function AdminDashboardPage() {
  const metrics = await getAdminOverviewMetrics();

  return (
    <div className="space-y-8">
      <div>
        <p className="text-[16px] font-medium tracking-[0.22em] text-gold-deep uppercase sm:text-[17px]">
          Atelier Operations
        </p>
        <h1 className="mt-1.5 font-display text-[46px] leading-[1.12] font-medium text-obsidian sm:text-[52px]">
          Executive Dashboard
        </h1>
      </div>

      {/* KPI Row */}
      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-md border border-sand bg-alabaster p-6">
          <Banknote className="size-5 text-gold-deep" aria-hidden="true" />
          <p className="mt-3 text-[16px] font-medium tracking-[0.14em] text-taupe uppercase">
            Verified Sales
          </p>
          <p className="price-php mt-1.5 font-serif text-[40px] font-medium text-obsidian">
            {formatPhpFromCentavos(metrics.totalSalesCentavos, {
              trimZeroCentavos: true,
            })}
          </p>
        </div>
        <div className="rounded-md border border-sand bg-alabaster p-6">
          <Package className="size-5 text-gold-deep" aria-hidden="true" />
          <p className="mt-3 text-[16px] font-medium tracking-[0.14em] text-taupe uppercase">
            Total Orders
          </p>
          <p className="price-php mt-1.5 font-serif text-[40px] font-medium text-obsidian">
            {metrics.totalOrders}
          </p>
        </div>
        <div className="rounded-md border border-sand bg-alabaster p-6">
          <Users className="size-5 text-gold-deep" aria-hidden="true" />
          <p className="mt-3 text-[16px] font-medium tracking-[0.14em] text-taupe uppercase">
            Customers
          </p>
          <p className="price-php mt-1.5 font-serif text-[40px] font-medium text-obsidian">
            {metrics.totalCustomers}
          </p>
        </div>
        <div className="rounded-md border border-sand bg-alabaster p-6">
          <AlertTriangle className="size-5 text-amber" aria-hidden="true" />
          <p className="mt-3 text-[16px] font-medium tracking-[0.14em] text-taupe uppercase">
            Low-Stock Variants
          </p>
          <p className="price-php mt-1.5 font-serif text-[40px] font-medium text-obsidian">
            {metrics.lowStockCount}
          </p>
        </div>
      </div>

      {/* Revenue Chart */}
      <section className="space-y-4 rounded-md border border-sand bg-alabaster p-6 sm:p-7">
        <h2 className="font-serif text-[32px] font-medium text-obsidian">
          Monthly PHP Revenue (Asia/Manila)
        </h2>
        <RevenueChart data={metrics.monthlyRevenue} />
      </section>

      {/* Low Stock & Recent Orders */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="space-y-4 rounded-md border border-sand bg-alabaster p-6">
          <h2 className="font-serif text-[30px] font-medium text-obsidian">
            Low-Stock Alerts
          </h2>
          {metrics.lowStockVariants.length === 0 ? (
            <p className="text-[18px] text-taupe">All active SKUs are above threshold.</p>
          ) : (
            <ul className="divide-y divide-sand/70 text-[18px]">
              {metrics.lowStockVariants.slice(0, 6).map((v) => (
                <li key={v.id} className="flex items-center justify-between gap-3 py-3">
                  <div>
                    <p className="font-medium text-obsidian">{v.productName}</p>
                    <p className="text-[17px] text-taupe">{v.sku} · {v.title}</p>
                  </div>
                  <span className="price-php shrink-0 font-semibold text-amber">
                    {v.stockQuantity - v.reservedQuantity} avail
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="space-y-4 rounded-md border border-sand bg-alabaster p-6">
          <h2 className="font-serif text-[30px] font-medium text-obsidian">
            Recent Orders
          </h2>
          {metrics.recentOrders.length === 0 ? (
            <p className="text-[18px] text-taupe">No orders recorded yet.</p>
          ) : (
            <ul className="divide-y divide-sand/70 text-[18px]">
              {metrics.recentOrders.slice(0, 6).map((o) => (
                <li key={o.id} className="flex items-center justify-between gap-3 py-3">
                  <div>
                    <p className="font-mono text-[17.5px] font-semibold text-obsidian">
                      {o.orderNumber}
                    </p>
                    <p className="text-[16.5px] text-taupe uppercase">
                      {o.status.replace("_", " ")} · {o.paymentStatus}
                    </p>
                  </div>
                  <span className="price-php shrink-0 font-semibold text-obsidian">
                    {formatPhpFromCentavos(o.totalCentavos)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
