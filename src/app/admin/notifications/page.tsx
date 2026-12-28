import type { Metadata } from "next";
import { PageHeader, Pill } from "@/components/ui/bits";
import { formatDateTime } from "@/lib/time";
import { requireAdmin } from "@/server/context";
import { db } from "@/server/db";
import { maskSecrets } from "@/server/notifications";

export const metadata: Metadata = { title: "SMS & email log" };

export default async function AdminNotificationsPage() {
  await requireAdmin();
  const [items, failed] = await Promise.all([
    db.notification.findMany({ orderBy: { createdAt: "desc" }, take: 150 }),
    db.notification.count({ where: { status: "FAILED" } }),
  ]);
  return (
    <>
      <PageHeader title="SMS & email log" description={`Every message the background worker sends. ${failed ? `${failed} failed: check the SMS gateway or email settings.` : "No failures."}`} />
      <div className="card overflow-x-auto">
        <table className="rtable w-full min-w-[760px] text-sm">
          <thead className="border-b border-line text-left text-xs uppercase tracking-wider text-muted"><tr><th className="p-3">When</th><th>Type</th><th>To</th><th>Message</th><th>Status</th></tr></thead>
          <tbody className="divide-y divide-line">
            {items.map((n) => (
              <tr key={n.id} className="align-top">
                <td className="whitespace-nowrap p-3 text-muted">{formatDateTime(n.createdAt)}</td>
                <td data-label="Type">{n.channel === "SMS" ? "SMS" : "Email"}</td>
                <td data-label="To" className="text-xs">{n.to}</td>
                {/* One-time codes and private links are never shown here. */}
                <td data-label="Message" className="max-w-md py-2 text-xs">{n.subject && <span className="block font-semibold">{maskSecrets(n.subject)}</span>}{maskSecrets(n.body).slice(0, 220)}</td>
                <td data-label="Status" className="pr-3"><Pill tone={n.status === "SENT" ? "green" : n.status === "FAILED" ? "brand" : "amber"}>{n.status.toLowerCase()}</Pill>{n.error && <span className="mt-1 block max-w-48 text-xs text-brand-dark">{n.error.slice(0, 120)}</span>}</td>
              </tr>
            ))}
            {items.length === 0 && <tr><td colSpan={5} className="p-3 text-muted">No messages yet.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
