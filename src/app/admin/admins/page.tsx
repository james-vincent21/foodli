import type { Metadata } from "next";
import { InviteAdminForm, ResendInviteButton } from "@/components/admin/admin-invites";
import { ActionButton } from "@/components/ui/action-button";
import { EmptyState, PageHeader, Pill } from "@/components/ui/bits";
import { formatDate, formatDateTime } from "@/lib/time";
import { revokeAdminInviteAction, setUserRoleAction } from "@/server/actions/admin";
import { requireAdmin } from "@/server/context";
import { db } from "@/server/db";
import { listPendingInvites } from "@/server/services/admin-invites";
import { isSuperAdmin } from "@/server/super-admin";

export const metadata: Metadata = { title: "Admins" };

export default async function AdminAdminsPage() {
  const me = await requireAdmin();
  const iAmSuper = isSuperAdmin(me);
  const [admins, invites] = await Promise.all([
    db.user.findMany({ where: { role: "ADMIN" }, orderBy: { createdAt: "asc" } }),
    iAmSuper ? listPendingInvites() : Promise.resolve([]),
  ]);
  const now = new Date();

  return (
    <>
      <PageHeader
        title="Admins"
        description={
          iAmSuper
            ? "Invite someone by email to help run Foodli. They get a link, sign in with that address and become an admin."
            : "The people who can run Foodli. Only a super admin can invite or remove admins."
        }
      />

      {iAmSuper && (
        <section className="card mb-6 p-5">
          <h2 className="mb-3 font-display text-lg font-bold">Invite an admin</h2>
          <InviteAdminForm />
        </section>
      )}

      {iAmSuper && (
        <section className="mb-6">
          <h2 className="mb-3 font-display text-lg font-bold">Pending invites</h2>
          {invites.length === 0 ? (
            <p className="text-sm text-muted">No open invites.</p>
          ) : (
            <div className="card divide-y divide-line">
              {invites.map((inv) => {
                const expired = inv.expiresAt < now;
                return (
                  <div key={inv.email} className="flex flex-wrap items-start gap-3 p-4">
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">{inv.email}</p>
                      <p className="text-xs text-muted">
                        Sent {formatDateTime(inv.createdAt)}
                        {inv.invitedBy ? ` by ${inv.invitedBy.name}` : ""} ·{" "}
                        {expired ? <span className="text-danger">expired</span> : `works until ${formatDateTime(inv.expiresAt)}`}
                      </p>
                    </div>
                    <div className="flex items-start gap-1">
                      <ResendInviteButton inviteId={inv.id} />
                      <ActionButton variant="ghost" action={revokeAdminInviteAction.bind(null, inv.id)} confirm={`Cancel the invite for ${inv.email}?`}>
                        Cancel
                      </ActionButton>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      <section>
        <h2 className="mb-3 font-display text-lg font-bold">Current admins</h2>
        {admins.length === 0 ? (
          <EmptyState title="No admins yet" />
        ) : (
          <div className="card divide-y divide-line">
            {admins.map((u) => {
              const superUser = isSuperAdmin(u);
              return (
                <div key={u.id} className={`flex flex-wrap items-center gap-3 p-4 ${u.banned ? "opacity-60" : ""}`}>
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">
                      {u.name} {u.id === me.id && <span className="text-xs text-muted">(you)</span>}
                    </p>
                    <p className="truncate text-xs text-muted">
                      {u.email} · joined {formatDate(u.createdAt)}
                    </p>
                  </div>
                  <Pill tone={superUser ? "brand" : "peach"}>{superUser ? "super admin" : "admin"}</Pill>
                  {u.banned && <Pill tone="zinc">blocked</Pill>}
                  {iAmSuper && !superUser && u.id !== me.id && (
                    <ActionButton variant="ghost" action={setUserRoleAction.bind(null, u.id, "CUSTOMER")} confirm={`Remove admin access from ${u.name}?`}>
                      Remove admin
                    </ActionButton>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </>
  );
}
