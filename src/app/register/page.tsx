import { RegisterForm } from "@/components/auth/AuthForms";
import { Container } from "@/components/layout/Container";

export const metadata = {
  title: "Create Account",
  description:
    "Join KASÉRA — Fine Jewelry to save wishlists, manage Philippine addresses, and track orders.",
};

export default function RegisterPage() {
  return (
    <div className="bg-ivory py-14 sm:py-20">
      <Container className="max-w-md space-y-6">
        <div className="text-center">
          <p className="text-xs font-medium tracking-[0.24em] text-gold-deep uppercase">
            KASÉRA Private Membership
          </p>
          <h1 className="mt-2 font-display text-4xl font-medium text-obsidian">
            Create Account
          </h1>
          <p className="mt-2 text-sm text-taupe">
            Enjoy faster checkout, order tracking, and verified purchase reviews.
          </p>
        </div>

        <RegisterForm />
      </Container>
    </div>
  );
}
