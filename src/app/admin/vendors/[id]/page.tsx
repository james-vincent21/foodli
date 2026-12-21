import { Star } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionButton } from "@/components/ui/action-button";
import { Money, PageHeader, Pill } from "@/components/ui/bits";
import { formatDate } from "@/lib/time";
import { vendorStatusAdminAction } from "@/server/actions/admin";
import { requireAdmin } from "@/server/context";
import { db } from "@/server/db";
import { vendorBalance } from "@/server/services/payouts";
import { publicUrl } from "@/server/storage";
import { VENDOR_TONE } from "@/lib/order-status";

export default async function AdminVendorPage({ params }: PageProps<"/admin/vendors/[id]">) {
  await requireAdmin();
  const { id } = await params;
  const v = await db.vendor.findUnique({
    where: { id },
    include: { user: true, city: true, cuisines: { include: { cuisine: true } }, zones: { include: { zone: true } }, _count: { select: { items: { where: { archived: false } }, vendorOrders: true } } },
  });
  if (!v) notFound();
  const balance = await vendorBalance(v.id);

  return (
    <>
      <PageHeader
        title={v.kitchenName}
        description={<>by {v.cookName} · applied {formatDate(v.createdAt)} · <Pill tone={VENDOR_TONE[v.status]}>{v.status.toLowerCase()}</Pill></>}
        actions={
          <>
            {v.status !== "APPROVED" && <ActionButton variant="primary" size="md" action={vendorStatusAdminAction.bind(null, v.id, "APPROVED")} confirm={v.status === "SUSPENDED" ? "Reactivate this kitchen?" : "Approve this kitchen? It goes live and the cook is notified."}>{v.status === "SUSPENDED" ? "Reactivate" : "Approve"}</ActionButton>}
            {v.status === "PENDING" && <ActionButton size="md" action={vendorStatusAdminAction.bind(null, v.id, "REJECTED")} prompt="Reason for the cook (sent by SMS and email):">Reject</ActionButton>}
            {v.status === "APPROVED" && <ActionButton size="md" action={vendorStatusAdminAction.bind(null, v.id, "SUSPENDED")} prompt="Reason for suspending (sent to the cook):">Suspend</ActionButton>}
            {v.status === "APPROVED" && <Link href={`/kitchens/${v.slug}`} className="self-center text-sm font-semibold text-brand">Public page →</Link>}
          </>
        }
      />
      {v.statusNote && <p className="mb-4 rounded-xl bg-brand-soft px-4 py-3 text-sm">Last note: {v.statusNote}</p>}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card p-5 text-sm">
          <h2 className="font-display text-lg font-semibold">Details</h2>
          <dl className="mt-3 grid grid-cols-[120px_1fr] gap-y-2">
            <dt className="text-muted">Phone</dt><dd>{v.phone}</dd>
            <dt className="text-muted">Email</dt><dd>{v.email ?? v.user.email}</dd>
            <dt className="text-muted">Address</dt><dd>{v.address}</dd>
            <dt className="text-muted">City</dt><dd>{v.city.name}</dd>
            <dt className="text-muted">Zones</dt><dd>{v.zones.map((z) => z.zone.name).join(", ")}</dd>
            <dt className="text-muted">Cuisines</dt><dd>{v.cuisines.map((c) => c.cuisine.name).join(", ")}</dd>
            <dt className="text-muted">Notice</dt><dd>{v.minNoticeMins} min · {v.isOpen ? "open" : "closed"}</dd>
            <dt className="text-muted">ID / licence</dt>
            <dd>{v.idDocumentKey ? <a href={`/admin/vendors/${v.id}/document`} target="_blank" rel="noreferrer" className="font-semibold text-brand hover:underline">Open document ↗</a> : "Not uploaded"}</dd>
          </dl>
        </section>
        <section className="card p-5 text-sm">
          <h2 className="font-display text-lg font-semibold">About the kitchen</h2>
          {v.bio && <p className="mt-3 font-medium">{v.bio}</p>}
          <p className="mt-2 whitespace-pre-line text-muted">{v.story || "No story yet."}</p>
          {v.photos.length > 0 && (
            <div className="mt-3 grid grid-cols-4 gap-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {v.photos.map((p) => <img key={p} src={publicUrl(p, 200)!} alt="" className="aspect-square rounded-lg object-cover" />)}
            </div>
          )}
        </section>
        <section className="card p-5 text-sm lg:col-span-2">
          <h2 className="font-display text-lg font-semibold">Activity</h2>
          <div className="mt-3 flex flex-wrap gap-8">
            <p><span className="block text-muted">Dishes</span><span className="text-lg font-semibold">{v._count.items}</span></p>
            <p><span className="block text-muted">Orders</span><span className="text-lg font-semibold">{v._count.vendorOrders}</span></p>
            <p><span className="block text-muted">Rating</span><span className="inline-flex items-center gap-1 text-lg font-semibold">{v.ratingCount ? <>{v.ratingAvg.toFixed(1)} <Star aria-hidden className="size-4 fill-amber-400 text-amber-400" /> <span className="text-sm font-normal text-muted">({v.ratingCount})</span></> : "–"}</span></p>
            <p><span className="block text-muted">Balance owed</span><span className="text-lg font-semibold"><Money value={balance.balance} /></span></p>
          </div>
          <Link href={`/admin/orders?vendor=${v.id}`} className="mt-3 inline-block font-semibold text-brand">Orders for this kitchen →</Link>
        </section>
      </div>
    </>
  );
}
