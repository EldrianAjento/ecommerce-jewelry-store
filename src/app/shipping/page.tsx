import { Container } from "@/components/layout/Container";
import { getShippingZones } from "@/features/catalog/queries";
import { formatPhpFromCentavos } from "@/lib/money";

export const metadata = {
  title: "Shipping Information",
  description:
    "Insured nationwide Philippine jewelry shipping rates and delivery timelines.",
};

export default async function ShippingPage() {
  const zones = await getShippingZones();

  return (
    <div className="atelier-section bg-ivory">
      <Container className="space-y-8 sm:space-y-10">
        <div className="max-w-3xl">
          <p className="text-xs font-medium tracking-[0.22em] text-gold-deep uppercase sm:text-sm">
            Insured Nationwide Delivery
          </p>
          <h1 className="mt-1.5 font-display text-fluid-h1 font-medium text-obsidian">
            Shipping Information (Philippines)
          </h1>
          <p className="mt-2.5 text-sm leading-relaxed text-taupe sm:text-base">
            Every order ships fully insured in discreet unbranded outer
            packaging with our signature ivory suede travel case inside. A
            recipient signature and valid government ID are required upon
            handoff.
          </p>
        </div>

        {zones.length === 0 ? (
          <div className="rounded-md border border-sand bg-alabaster p-8 text-center text-sm text-taupe sm:p-10 sm:text-base">
            <p className="font-serif text-lg text-obsidian">
              Insured courier schedule is temporarily updating
            </p>
            <p className="mt-1.5">
              Please contact our concierge desk for current Philippine insured
              shipping rates and estimated delivery windows.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-md border border-sand bg-alabaster">
            <table className="w-full min-w-[540px] text-left text-sm sm:text-base">
              <thead className="border-b border-sand bg-champagne/60 text-xs tracking-[0.14em] text-obsidian uppercase">
                <tr>
                  <th className="px-4 py-3.5 sm:px-6 sm:py-4">Region / Zone</th>
                  <th className="px-4 py-3.5 sm:px-6 sm:py-4">Standard Rate</th>
                  <th className="px-4 py-3.5 sm:px-6 sm:py-4">
                    Complimentary Over
                  </th>
                  <th className="px-4 py-3.5 sm:px-6 sm:py-4">
                    Estimated Delivery
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sand/70">
                {zones.map((zone) => (
                  <tr key={zone.code}>
                    <td className="px-4 py-3.5 font-medium text-obsidian sm:px-6 sm:py-4">
                      {zone.name}
                    </td>
                    <td className="price-php px-4 py-3.5 text-obsidian sm:px-6 sm:py-4">
                      {formatPhpFromCentavos(zone.flatRateCentavos)}
                    </td>
                    <td className="price-php px-4 py-3.5 text-emerald sm:px-6 sm:py-4">
                      {zone.freeShippingThresholdCentavos
                        ? formatPhpFromCentavos(
                            zone.freeShippingThresholdCentavos,
                            {
                              trimZeroCentavos: true,
                            }
                          )
                        : "—"}
                    </td>
                    <td className="px-4 py-3.5 text-taupe sm:px-6 sm:py-4">
                      {zone.estimatedDaysMin}–{zone.estimatedDaysMax} business
                      days
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Container>
    </div>
  );
}
