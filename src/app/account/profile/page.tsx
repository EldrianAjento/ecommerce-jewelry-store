import { requireAuth } from "@/features/auth/guards";

export default async function AccountProfilePage() {
  const profile = await requireAuth("/account/profile");

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-[46px] leading-[1.12] font-medium text-obsidian sm:text-[52px]">
          Profile Settings
        </h1>
        <p className="mt-2 text-[19px] text-taupe">
          Your identity is verified server-side via Supabase Auth. Role permissions are immutable from the client.
        </p>
      </div>

      <div className="max-w-2xl space-y-5 rounded-md border border-sand bg-alabaster p-6 text-[19px] sm:p-7">
        <div>
          <p className="text-[16px] font-medium tracking-[0.16em] text-taupe uppercase">Full Name</p>
          <p className="mt-1.5 font-medium text-obsidian">
            {profile.fullName || "Not set"}
          </p>
        </div>
        <div>
          <p className="text-[16px] font-medium tracking-[0.16em] text-taupe uppercase">Email</p>
          <p className="mt-1.5 font-medium text-obsidian">{profile.email}</p>
        </div>
        <div>
          <p className="text-[16px] font-medium tracking-[0.16em] text-taupe uppercase">Account Role</p>
          <p className="mt-1.5 font-mono text-[17.5px] font-semibold text-gold-deep uppercase">
            {profile.role}
          </p>
        </div>
      </div>
    </div>
  );
}
