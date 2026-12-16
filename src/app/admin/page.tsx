import { AlertTriangle, Banknote, Package, Users } from "lucide-react";
import { RevenueChart } from "@/components/admin/RevenueChart";
import { getAdminOverviewMetrics } from "@/features/admin/queries";
import { formatPhilippineDateTime } from "@/lib/datetime";
import { formatPhpFromCentavos } from "@/lib/money";

export default async function AdminDashboardPage() {
  const metrics = await getAdminOverviewMetrics();

  return (
    <div className="space-y-6 sm:space-y-8">
      <div>
        <p className="text-xs font-medium tracking-[0.22em] text-gold-deep uppercase sm:text-sm">
          KASÉRA Operations
        </p>
        <h1 className="mt-1 font-display text-fluid-h1 font-medium text-obsidian">
          Executive Dashboard
        </h1>
      </div>

      {metrics.queryError ? (
        <p
          role="alert"
          className="rounded-md border border-burgundy/40 bg-burgundy/5 p-4 text-sm text-burgundy"
        >
          {metrics.queryError}
        </p>
      ) : null}

      {/* KPI Row */}
      <div className="grid grid-cols-2 gap-3.5 sm:gap-5 xl:grid-cols-4">
        <div className="rounded-md border border-sand bg-alabaster p-4 sm:p-6">
          <Banknote className="size-5 text-gold-deep" aria-hidden="true" />
          <p className="mt-2.5 text-xs font-medium tracking-[0.12em] text-taupe uppercase">
            Verified Sales
          </p>
          <p className="price-php mt-1 truncate font-serif text-2xl font-medium text-obsidian sm:text-3xl">
            {formatPhpFromCentavos(metrics.totalSalesCentavos, {
              trimZeroCentavos: true,
            })}
          </p>
        </div>
        <div className="rounded-md border border-sand bg-alabaster p-4 sm:p-6">
          <Package className="size-5 text-gold-deep" aria-hidden="true" />
          <p className="mt-2.5 text-xs font-medium tracking-[0.12em] text-taupe uppercase">
            Total Orders
          </p>
          <p className="price-php mt-1 font-serif text-2xl font-medium text-obsidian sm:text-3xl">
            {metrics.totalOrders}
          </p>
        </div>
        <div className="rounded-md border border-sand bg-alabaster p-4 sm:p-6">
          <Users className="size-5 text-gold-deep" aria-hidden="true" />
          <p className="mt-2.5 text-xs font-medium tracking-[0.12em] text-taupe uppercase">
            Customers
          </p>
          <p className="price-php mt-1 font-serif text-2xl font-medium text-obsidian sm:text-3xl">
            {metrics.totalCustomers}
          </p>
        </div>
        <div className="rounded-md border border-sand bg-alabaster p-4 sm:p-6">
          <AlertTriangle className="size-5 text-amber" aria-hidden="true" />
          <p className="mt-2.5 text-xs font-medium tracking-[0.12em] text-taupe uppercase">
            Low-Stock Variants
          </p>
          <p className="price-php mt-1 font-serif text-2xl font-medium text-obsidian sm:text-3xl">
            {metrics.lowStockCount}
          </p>
        </div>
      </div>

      {/* Revenue Chart */}
      <section className="space-y-4 rounded-md border border-sand bg-alabaster p-4 sm:p-6 lg:p-7">
        <h2 className="font-serif text-fluid-h3 font-medium text-obsidian">
          Monthly PHP Revenue (Philippine Time · UTC+08:00)
        </h2>
        <RevenueChart data={metrics.monthlyRevenue} />
      </section>

      {/* Low Stock & Recent Orders */}
      <div className="grid gap-5 lg:grid-cols-2 lg:gap-6">
        <section className="space-y-3.5 rounded-md border border-sand bg-alabaster p-4 sm:p-6">
          <h2 className="font-serif text-fluid-h3 font-medium text-obsidian">
            Low-Stock Alerts
          </h2>
          {metrics.lowStockVariants.length === 0 ? (
            <p className="text-sm text-taupe">
              All active SKUs are above threshold.
            </p>
          ) : (
            <ul className="divide-y divide-sand/70 text-sm">
              {metrics.lowStockVariants.slice(0, 6).map((v) => (
                <li
                  key={v.id}
                  className="flex items-center justify-between gap-3 py-3"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium text-obsidian">
                      {v.productName}
                    </p>
                    <p className="truncate text-xs text-taupe">
                      {v.sku} · {v.title}
                    </p>
                  </div>
                  <span className="price-php shrink-0 font-semibold text-amber">
                    {v.stockQuantity - v.reservedQuantity} avail
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="space-y-3.5 rounded-md border border-sand bg-alabaster p-4 sm:p-6">
          <h2 className="font-serif text-fluid-h3 font-medium text-obsidian">
            Recent Orders
          </h2>
          {metrics.recentOrders.length === 0 ? (
            <p className="text-sm text-taupe">No orders recorded yet.</p>
          ) : (
            <ul className="divide-y divide-sand/70 text-sm">
              {metrics.recentOrders.slice(0, 6).map((o) => (
                <li
                  key={o.id}
                  className="flex items-center justify-between gap-3 py-3"
                >
                  <div className="min-w-0">
                    <p className="truncate font-mono text-xs font-semibold text-obsidian sm:text-sm">
                      {o.orderNumber}
                    </p>
                    <p className="text-xs text-taupe uppercase">
                      {o.status.replaceAll("_", " ")} ·{" "}
                      {o.paymentStatus.replaceAll("_", " ")}
                    </p>
                    {o.createdAt ? (
                      <p className="mt-0.5 text-xs text-taupe">
                        {formatPhilippineDateTime(o.createdAt, {
                          includeOffset: false,
                        })}
                      </p>
                    ) : null}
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
