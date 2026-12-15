import { Container } from "@/components/layout/Container";
import { getShippingZones } from "@/features/catalog/queries";
import { formatPhpFromCentavos } from "@/lib/money";

export const metadata = {
  title: "Shipping Information",
  description: "Insured nationwide Philippine jewelry shipping rates and delivery timelines.",
};

export default async function ShippingPage() {
  const zones = await getShippingZones();

  return (
    <div className="atelier-section bg-ivory">
      <Container className="space-y-10">
        <div className="max-w-3xl">
          <p className="text-[16px] font-medium tracking-[0.22em] text-gold-deep uppercase sm:text-[17px]">
            Insured Nationwide Delivery
          </p>
          <h1 className="mt-2 font-display text-[50px] leading-[1.1] font-medium text-obsidian sm:text-[60px]">
            Shipping Information (Philippines)
          </h1>
          <p className="mt-3 text-[19px] leading-relaxed text-taupe sm:text-[20px]">
            Every order ships fully insured in discreet unbranded outer
            packaging with our signature ivory suede travel case inside. A
            recipient signature and valid government ID are required upon handoff.
          </p>
        </div>

        <div className="overflow-x-auto rounded-md border border-sand bg-alabaster">
          <table className="w-full min-w-[640px] text-left text-[19px]">
            <thead className="border-b border-sand bg-champagne/60 text-[16px] tracking-[0.14em] text-obsidian uppercase">
              <tr>
                <th className="px-6 py-4">Region / Zone</th>
                <th className="px-6 py-4">Standard Rate</th>
                <th className="px-6 py-4">Complimentary Over</th>
                <th className="px-6 py-4">Estimated Delivery</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-sand/70">
              {zones.map((zone) => (
                <tr key={zone.code}>
                  <td className="px-6 py-4 font-medium text-obsidian">
                    {zone.name}
                  </td>
                  <td className="price-php px-6 py-4 text-obsidian">
                    {formatPhpFromCentavos(zone.flatRateCentavos)}
                  </td>
                  <td className="price-php px-6 py-4 text-emerald">
                    {zone.freeShippingThresholdCentavos
                      ? formatPhpFromCentavos(zone.freeShippingThresholdCentavos, {
                          trimZeroCentavos: true,
                        })
                      : "—"}
                  </td>
                  <td className="px-6 py-4 text-taupe">
                    {zone.estimatedDaysMin}–{zone.estimatedDaysMax} business days
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Container>
    </div>
  );
}
