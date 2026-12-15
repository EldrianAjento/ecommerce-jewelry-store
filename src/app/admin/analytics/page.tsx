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
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-[46px] leading-[1.12] font-medium text-obsidian sm:text-[52px]">
          Sales &amp; Inventory Analytics
        </h1>
        <p className="mt-2 text-[19px] text-taupe">
          Verified PayMongo PHP revenue performance and atelier stock health.
        </p>
      </div>

      <div className="grid gap-5 sm:grid-cols-3 lg:gap-6">
        <div className="rounded-md border border-sand bg-alabaster p-6">
          <p className="text-[16px] font-medium tracking-[0.14em] text-taupe uppercase">
            Gross Verified Revenue
          </p>
          <p className="price-php mt-2 font-serif text-[40px] font-medium text-obsidian">
            {formatPhpFromCentavos(metrics.totalSalesCentavos)}
          </p>
        </div>
        <div className="rounded-md border border-sand bg-alabaster p-6">
          <p className="text-[16px] font-medium tracking-[0.14em] text-taupe uppercase">
            Average Order Value
          </p>
          <p className="price-php mt-2 font-serif text-[40px] font-medium text-obsidian">
            {formatPhpFromCentavos(aovCentavos)}
          </p>
        </div>
        <div className="rounded-md border border-sand bg-alabaster p-6">
          <p className="text-[16px] font-medium tracking-[0.14em] text-taupe uppercase">
            SKUs Needing Restock
          </p>
          <p className="price-php mt-2 font-serif text-[40px] font-medium text-obsidian">
            {metrics.lowStockCount}
          </p>
        </div>
      </div>

      <section className="space-y-4 rounded-md border border-sand bg-alabaster p-6 sm:p-7">
        <h2 className="font-serif text-[32px] font-medium text-obsidian">
          Monthly Revenue Trend (PHP)
        </h2>
        <RevenueChart data={metrics.monthlyRevenue} />
      </section>
    </div>
  );
}
