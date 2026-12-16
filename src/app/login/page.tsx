import { LoginForm } from "@/components/auth/AuthForms";
import { Container } from "@/components/layout/Container";

export const metadata = {
  title: "Sign In",
  description:
    "Access your KASÉRA — Fine Jewelry account, saved addresses, wishlist, and order history.",
};

interface LoginPageProps {
  searchParams: Promise<{ next?: string }>;
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const { next } = await searchParams;

  return (
    <div className="bg-ivory py-14 sm:py-20">
      <Container className="max-w-md space-y-6">
        <div className="text-center">
          <p className="text-xs font-medium tracking-[0.24em] text-gold-deep uppercase">
            KASÉRA Client Access
          </p>
          <h1 className="mt-2 font-display text-4xl font-medium text-obsidian">
            Welcome Back
          </h1>
          <p className="mt-2 text-sm text-taupe">
            Sign in with your Supabase-secured KASÉRA account credentials.
          </p>
        </div>

        <LoginForm nextPath={next ?? "/account"} />
      </Container>
    </div>
  );
}
