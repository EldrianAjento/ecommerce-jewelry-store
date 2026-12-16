"use client";

import { useActionState } from "react";
import Link from "next/link";
import { AlertCircle, CheckCircle2, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  loginAction,
  registerAction,
  requestPasswordResetAction,
  type AuthActionResult,
} from "@/features/auth/actions";

const initial: AuthActionResult = { status: "idle", message: "" };

export function LoginForm({ nextPath = "/account" }: { nextPath?: string }) {
  const [state, action, pending] = useActionState(loginAction, initial);

  return (
    <form
      action={action}
      className="space-y-5 rounded-md border border-sand bg-alabaster p-6 sm:p-8"
    >
      <input type="hidden" name="next" value={nextPath} />

      <div className="space-y-1.5">
        <Label htmlFor="login-email">Email Address</Label>
        <Input
          id="login-email"
          name="email"
          type="email"
          autoComplete="email"
          required
          placeholder="client@example.ph"
          className="border-sand bg-ivory"
        />
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <Label htmlFor="login-password">Password</Label>
          <Link
            href="/forgot-password"
            className="text-xs text-gold-deep hover:underline"
          >
            Forgot password?
          </Link>
        </div>
        <Input
          id="login-password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          minLength={10}
          className="border-sand bg-ivory"
        />
      </div>

      {state.status === "error" ? (
        <p
          role="alert"
          className="flex items-start gap-2 rounded-md border border-burgundy/40 bg-burgundy/5 p-3 text-xs text-burgundy"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          {state.message}
        </p>
      ) : null}

      <Button
        type="submit"
        disabled={pending}
        className="h-11 w-full bg-obsidian text-xs font-medium tracking-[0.15em] text-ivory uppercase hover:bg-obsidian/90 sm:h-12 sm:text-sm"
      >
        <Lock className="mr-2 size-4" aria-hidden="true" />
        {pending ? "Signing In..." : "Sign In"}
      </Button>

      <p className="text-center text-sm text-taupe">
        New to Aurelia Atelier?{" "}
        <Link href="/register" className="font-medium text-obsidian underline">
          Create an account
        </Link>
      </p>
    </form>
  );
}

export function RegisterForm() {
  const [state, action, pending] = useActionState(registerAction, initial);

  return (
    <form
      action={action}
      className="space-y-5 rounded-md border border-sand bg-alabaster p-6 sm:p-8"
    >
      <div className="space-y-1.5">
        <Label htmlFor="reg-name">Full Name</Label>
        <Input
          id="reg-name"
          name="fullName"
          required
          placeholder="Clara Santos"
          className="border-sand bg-ivory"
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="reg-email">Email Address</Label>
        <Input
          id="reg-email"
          name="email"
          type="email"
          autoComplete="email"
          required
          placeholder="clara@example.ph"
          className="border-sand bg-ivory"
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="reg-password">Password (min. 10 characters)</Label>
        <Input
          id="reg-password"
          name="password"
          type="password"
          autoComplete="new-password"
          required
          minLength={10}
          className="border-sand bg-ivory"
        />
      </div>

      {state.status === "error" ? (
        <p
          role="alert"
          className="flex items-start gap-2 rounded-md border border-burgundy/40 bg-burgundy/5 p-3 text-xs text-burgundy"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          {state.message}
        </p>
      ) : null}

      {state.status === "success" ? (
        <p
          role="status"
          className="flex items-start gap-2 rounded-md border border-emerald/40 bg-emerald/10 p-3 text-xs text-emerald"
        >
          <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          {state.message}
        </p>
      ) : null}

      <Button
        type="submit"
        disabled={pending}
        className="h-11 w-full bg-obsidian text-xs font-medium tracking-[0.15em] text-ivory uppercase hover:bg-obsidian/90 sm:h-12 sm:text-sm"
      >
        {pending ? "Creating Account..." : "Create Account"}
      </Button>

      <p className="text-center text-sm text-taupe">
        Already have an account?{" "}
        <Link href="/login" className="font-medium text-obsidian underline">
          Sign in
        </Link>
      </p>
    </form>
  );
}

export function ForgotPasswordForm() {
  const [state, action, pending] = useActionState(
    requestPasswordResetAction,
    initial
  );

  return (
    <form
      action={action}
      className="space-y-5 rounded-md border border-sand bg-alabaster p-6 sm:p-8"
    >
      <div className="space-y-1.5">
        <Label htmlFor="reset-email">Account Email Address</Label>
        <Input
          id="reset-email"
          name="email"
          type="email"
          required
          placeholder="client@example.ph"
          className="border-sand bg-ivory"
        />
      </div>

      {state.status === "error" ? (
        <p role="alert" className="text-xs text-burgundy">
          {state.message}
        </p>
      ) : null}

      {state.status === "success" ? (
        <p role="status" className="text-xs text-emerald">
          {state.message}
        </p>
      ) : null}

      <Button
        type="submit"
        disabled={pending}
        className="h-11 w-full bg-obsidian text-xs font-medium tracking-[0.15em] text-ivory uppercase hover:bg-obsidian/90 sm:h-12 sm:text-sm"
      >
        {pending ? "Sending Reset Link..." : "Send Single-Use Reset Link"}
      </Button>
    </form>
  );
}
