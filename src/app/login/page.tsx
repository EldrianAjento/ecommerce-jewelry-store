import { AlertCircle } from "lucide-react";
import { LoginForm } from "@/components/auth/AuthForms";
import { Container } from "@/components/layout/Container";
import { sanitizeRedirectPath } from "@/lib/security/redirect";

export const metadata = {
  title: "Sign In",
  description:
    "Access your KASÉRA — Fine Jewelry account, saved addresses, wishlist, and order history.",
};

interface LoginPageProps {
  searchParams: Promise<{ next?: string; error?: string }>;
}

const AUTH_ERROR_MESSAGES: Record<string, string> = {
  auth_callback_failed:
    "Your verification or password reset link has expired or is invalid. Please sign in or request a new link.",
  auth_unavailable:
    "Authentication service is temporarily unavailable. Please try again later.",
};

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const { next, error } = await searchParams;
  const safeNext = sanitizeRedirectPath(next, "/account");
  const callbackError =
    typeof error === "string" ? AUTH_ERROR_MESSAGES[error] ?? null : null;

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

        {callbackError ? (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-md border border-burgundy/40 bg-burgundy/5 p-4 text-xs leading-relaxed text-burgundy sm:text-sm"
          >
            <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <span>{callbackError}</span>
          </div>
        ) : null}

        <LoginForm nextPath={safeNext} />
      </Container>
    </div>
  );
}
