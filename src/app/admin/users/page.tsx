import type { Metadata } from "next";
import Link from "next/link";
import { ActionButton } from "@/components/ui/action-button";
import { PageHeader, Pill } from "@/components/ui/bits";
import { cn } from "@/lib/cn";
import { formatDate } from "@/lib/time";
import type { Role } from "@/generated/prisma/enums";
import { setUserBannedAction, setUserRoleAction } from "@/server/actions/admin";
import { requireAdmin } from "@/server/context";
import { db } from "@/server/db";
import { isPlaceholderEmail } from "@/server/notifications";
import { isSuperAdmin } from "@/server/super-admin";

export const metadata: Metadata = { title: "Customers & staff" };
const ROLES: Role[] = ["CUSTOMER", "VENDOR", "DELIVERY", "ADMIN"];

export default async function AdminUsersPage({ searchParams }: PageProps<"/admin/users">) {
  const me = await requireAdmin();
  const iAmSuper = isSuperAdmin(me);
  const sp = await searchParams;
  const role = ROLES.includes(sp.role as Role) ? (sp.role as Role) : undefined;
  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  const users = await db.user.findMany({
    where: {
      ...(role ? { role } : {}),
      ...(q ? { OR: [{ name: { contains: q, mode: "insensitive" } }, { email: { contains: q, mode: "insensitive" } }, { phoneNumber: { contains: q } }] } : {}),
    },
    orderBy: { createdAt: "desc" },
    take: 200,
    include: { _count: { select: { orders: { where: { placedAt: { not: null } } } } } },
  });
  return (
    <>
      <PageHeader
        title="Customers & staff"
        description={`Give delivery staff the Delivery role so they can update orders from their phone. Block accounts that abuse the platform.${iAmSuper ? "" : " Only a super admin can add or remove admins."}`}
      />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {[undefined, ...ROLES].map((r) => (
          <Link key={r ?? "all"} href={r ? `/admin/users?role=${r}` : "/admin/users"} className={cn("rounded-full px-4 py-1.5 text-sm font-semibold", r === role ? "bg-ink text-white" : "bg-white text-muted ring-1 ring-line")}>
            {r ? r.charAt(0) + r.slice(1).toLowerCase() : "All"}
          </Link>
        ))}
        <form className="ml-auto">{role && <input type="hidden" name="role" value={role} />}<input name="q" defaultValue={q} placeholder="Name, email or phone" className="field h-9 w-56" /></form>
      </div>
      <div className="card overflow-x-auto">
        <table className="rtable w-full min-w-[760px] text-sm">
          <thead className="border-b border-line text-left text-xs uppercase tracking-wider text-muted"><tr><th className="p-3">User</th><th>Contact</th><th>Joined</th><th>Orders</th><th>Role</th><th /></tr></thead>
          <tbody className="divide-y divide-line">
            {users.map((u) => {
              const superUser = isSuperAdmin(u);
              const canManage = u.id !== me.id && !superUser && (u.role !== "ADMIN" || iAmSuper);
              return (
              <tr key={u.id} className={u.banned ? "opacity-60" : ""}>
                <td className="p-3 font-medium">{u.name} {u.banned && <Pill tone="zinc">blocked</Pill>}</td>
                <td data-label="Contact" className="text-xs">{u.phoneNumber}<span className="block text-muted">{isPlaceholderEmail(u.email) ? "" : u.email}</span></td>
                <td data-label="Joined" className="text-muted">{formatDate(u.createdAt)}</td>
                <td data-label="Orders">{u._count.orders}</td>
                <td data-label="Role"><Pill tone={u.role === "ADMIN" ? "brand" : u.role === "CUSTOMER" ? "neutral" : "green"}>{superUser ? "super admin" : u.role.toLowerCase()}</Pill></td>
                <td className="whitespace-nowrap pr-3 text-right">
                  {canManage && (
                    <>
                      {u.role === "CUSTOMER" && <ActionButton variant="ghost" action={setUserRoleAction.bind(null, u.id, "DELIVERY")} confirm={`Make ${u.name} delivery staff?`}>Make delivery</ActionButton>}
                      {u.role === "DELIVERY" && <ActionButton variant="ghost" action={setUserRoleAction.bind(null, u.id, "CUSTOMER")}>Remove delivery</ActionButton>}
                      {u.role !== "ADMIN" && iAmSuper && <ActionButton variant="ghost" action={setUserRoleAction.bind(null, u.id, "ADMIN")} confirm={`Give ${u.name} full admin access?`}>Make admin</ActionButton>}
                      {u.role === "ADMIN" && <ActionButton variant="ghost" action={setUserRoleAction.bind(null, u.id, "CUSTOMER")} confirm={`Remove admin access from ${u.name}?`}>Remove admin</ActionButton>}
                      <ActionButton variant="ghost" action={setUserBannedAction.bind(null, u.id, !u.banned)} confirm={u.banned ? undefined : `Block ${u.name}? They are signed out everywhere.`}>{u.banned ? "Unblock" : "Block"}</ActionButton>
                    </>
                  )}
                </td>
              </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}
