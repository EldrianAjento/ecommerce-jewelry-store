import { ForgotPasswordForm } from "@/components/auth/AuthForms";
import { Container } from "@/components/layout/Container";

export const metadata = {
  title: "Reset Password",
  description: "Request an expiring single-use password reset link.",
};

export default function ForgotPasswordPage() {
  return (
    <div className="bg-ivory py-14 sm:py-20">
      <Container className="max-w-md space-y-6">
        <div className="text-center">
          <p className="text-xs font-medium tracking-[0.24em] text-gold-deep uppercase">
            KASÉRA Account Recovery
          </p>
          <h1 className="mt-2 font-display text-4xl font-medium text-obsidian">
            Reset Password
          </h1>
          <p className="mt-2 text-sm text-taupe">
            Enter your email to receive a secure single-use reset link.
          </p>
        </div>

        <ForgotPasswordForm />
      </Container>
    </div>
  );
}
