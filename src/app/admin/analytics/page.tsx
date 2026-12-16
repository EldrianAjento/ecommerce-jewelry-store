import { RevenueChart } from "@/components/admin/RevenueChart";
import { getAdminOverviewMetrics } from "@/features/admin/queries";
import { formatPhpFromCentavos } from "@/lib/money";

export default async function AdminAnalyticsPage() {
  const metrics = await getAdminOverviewMetrics();
  const aovCentavos =
    metrics.totalOrders > 0
      ? Math.round(metrics.totalSalesCentavos / metrics.totalOrders)
      : 0;

  return (
    <div className="space-y-5 sm:space-y-6">
      <div>
        <h1 className="font-display text-fluid-h1 font-medium text-obsidian">
          Sales &amp; Inventory Analytics
        </h1>
        <p className="mt-1.5 text-sm text-taupe sm:text-base">
          Verified PayMongo PHP revenue performance and atelier stock health.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3 sm:gap-5 lg:gap-6">
        <div className="rounded-md border border-sand bg-alabaster p-5 sm:p-6">
          <p className="text-xs font-medium tracking-[0.14em] text-taupe uppercase">
            Gross Verified Revenue
          </p>
          <p className="price-php mt-1.5 font-serif text-2xl font-medium text-obsidian sm:text-3xl">
            {formatPhpFromCentavos(metrics.totalSalesCentavos)}
          </p>
        </div>
        <div className="rounded-md border border-sand bg-alabaster p-5 sm:p-6">
          <p className="text-xs font-medium tracking-[0.14em] text-taupe uppercase">
            Average Order Value
          </p>
          <p className="price-php mt-1.5 font-serif text-2xl font-medium text-obsidian sm:text-3xl">
            {formatPhpFromCentavos(aovCentavos)}
          </p>
        </div>
        <div className="rounded-md border border-sand bg-alabaster p-5 sm:p-6">
          <p className="text-xs font-medium tracking-[0.14em] text-taupe uppercase">
            SKUs Needing Restock
          </p>
          <p className="price-php mt-1.5 font-serif text-2xl font-medium text-obsidian sm:text-3xl">
            {metrics.lowStockCount}
          </p>
        </div>
      </div>

      <section className="space-y-4 rounded-md border border-sand bg-alabaster p-4 sm:p-6 lg:p-7">
        <h2 className="font-serif text-fluid-h3 font-medium text-obsidian">
          Monthly Revenue Trend (PHP)
        </h2>
        <RevenueChart data={metrics.monthlyRevenue} />
      </section>
    </div>
  );
}
