import {
  ProfileUpdateForm,
  UpdatePasswordForm,
} from "@/components/auth/AuthForms";
import { requireAuth } from "@/features/auth/guards";

export default async function AccountProfilePage() {
  const profile = await requireAuth("/account/profile");

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-fluid-h1 font-medium text-obsidian">
          Profile Settings
        </h1>
        <p className="mt-1.5 text-sm text-taupe sm:text-base">
          Your identity is verified server-side via Supabase Auth. Role
          permissions are immutable from the client.
        </p>
      </div>

      <div className="max-w-2xl space-y-6">
        <div className="grid gap-4 rounded-md border border-sand bg-alabaster p-5 text-sm sm:grid-cols-2 sm:p-7 sm:text-base">
          <div>
            <p className="text-xs font-medium tracking-[0.16em] text-taupe uppercase">
              Account Email
            </p>
            <p className="mt-1 break-all font-medium text-obsidian">
              {profile.email}
            </p>
          </div>
          <div>
            <p className="text-xs font-medium tracking-[0.16em] text-taupe uppercase">
              Account Role
            </p>
            <p className="mt-1 font-mono text-sm font-semibold text-gold-deep uppercase">
              {profile.role}
            </p>
          </div>
        </div>

        <ProfileUpdateForm
          defaultFullName={profile.fullName}
          defaultPhone={profile.phone ?? ""}
        />

        <UpdatePasswordForm />
      </div>
    </div>
  );
}
