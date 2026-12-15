import { CheckoutClientView } from "@/components/cart/CheckoutClientView";
import { Container } from "@/components/layout/Container";
import { getCurrentProfile } from "@/features/auth/guards";
import { getShippingZones } from "@/features/catalog/queries";

export const metadata = {
  title: "Secure Checkout",
  description:
    "Complete your Philippine fine jewelry purchase securely via PayMongo Hosted Checkout.",
};

export default async function CheckoutPage() {
  const [shippingZones, profile] = await Promise.all([
    getShippingZones(),
    getCurrentProfile(),
  ]);

  return (
    <div className="overflow-x-clip bg-ivory py-10 sm:py-14 lg:py-16">
      <Container className="max-w-[1640px]">
        <div className="mb-8 space-y-2.5 sm:mb-10">
          <p className="text-[16px] font-medium tracking-[0.22em] text-gold-deep uppercase sm:text-[17px]">
            PayMongo Encrypted Checkout
          </p>
          <h1 className="font-display text-[50px] leading-[1.1] font-medium text-obsidian sm:text-[58px]">
            Checkout
          </h1>
          <p className="max-w-2xl text-[19px] leading-relaxed text-taupe sm:text-[20px]">
            Insured nationwide Philippine delivery with server-verified PHP
            pricing and zero payment card storage.
          </p>
        </div>

        <CheckoutClientView
          shippingZones={shippingZones}
          defaultEmail={profile?.email ?? ""}
          defaultName={profile?.fullName ?? ""}
        />
      </Container>
    </div>
  );
}
