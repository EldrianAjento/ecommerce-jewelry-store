import { requireAuth } from "@/features/auth/guards";

export default async function AccountProfilePage() {
  const profile = await requireAuth("/account/profile");

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-fluid-h1 font-medium text-obsidian">
          Profile Settings
        </h1>
        <p className="mt-1.5 text-sm text-taupe sm:text-base">
          Your identity is verified server-side via Supabase Auth. Role
          permissions are immutable from the client.
        </p>
      </div>

      <div className="max-w-2xl space-y-5 rounded-md border border-sand bg-alabaster p-5 text-sm sm:p-7 sm:text-base">
        <div>
          <p className="text-xs font-medium tracking-[0.16em] text-taupe uppercase">
            Full Name
          </p>
          <p className="mt-1 font-medium text-obsidian">
            {profile.fullName || "Not set"}
          </p>
        </div>
        <div>
          <p className="text-xs font-medium tracking-[0.16em] text-taupe uppercase">
            Email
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
    </div>
  );
}
