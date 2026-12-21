import { PhoneSection } from "@/components/account/phone-section";
import { PasswordForm, ProfileBasicsForm } from "@/components/account/account-settings";
import type { CurrentUser } from "@/server/auth";
import { db } from "@/server/db";
import { isPlaceholderEmail } from "@/server/notifications";
import { publicUrl } from "@/server/storage";

/** Profile photo, name, mobile number and password: shared by /account and the kitchen dashboard. */
export async function AccountSections({ user }: { user: CurrentUser }) {
  const hasPassword = (await db.account.count({ where: { userId: user.id, providerId: "credential" } })) > 0;
  const placeholder = isPlaceholderEmail(user.email);
  return (
    <>
      <section className="card p-6">
        <h2 className="mb-5 font-display text-lg font-semibold">Profile</h2>
        <ProfileBasicsForm name={user.name} image={publicUrl(user.image, 240)} />
        <div className="mt-8 border-t border-line pt-6">
          <h3 className="text-sm font-semibold">Mobile number</h3>
          <div className="mt-2"><PhoneSection phone={user.phoneNumber} /></div>
        </div>
      </section>
      <section className="card p-6">
        <h2 className="mb-1 font-display text-lg font-semibold">Password</h2>
        {placeholder && !hasPassword ? (
          <p className="text-sm text-muted">You sign in with a code sent to your mobile number, so there is no password to manage.</p>
        ) : (
          <>
            <p className="mb-5 text-sm text-muted">{placeholder ? "" : <>Signed in as <span className="font-medium text-ink">{user.email}</span>{user.emailVerified ? "" : " (not confirmed yet)"}.</>}</p>
            <PasswordForm hasPassword={hasPassword} email={placeholder ? null : user.email} />
          </>
        )}
      </section>
    </>
  );
}
