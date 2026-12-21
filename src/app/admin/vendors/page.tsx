import { ChefHat } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState, PageHeader, Pill } from "@/components/ui/bits";
import { cn } from "@/lib/cn";
import { VENDOR_TONE } from "@/lib/order-status";
import { formatDate } from "@/lib/time";
import type { VendorStatus } from "@/generated/prisma/enums";
import { requireAdmin } from "@/server/context";
import { db } from "@/server/db";

export const metadata: Metadata = { title: "Kitchens" };
const TABS: (VendorStatus | "ALL")[] = ["PENDING", "APPROVED", "SUSPENDED", "REJECTED", "ALL"];

export default async function AdminVendorsPage({ searchParams }: PageProps<"/admin/vendors">) {
  await requireAdmin();
  const sp = await searchParams;
  const status = (TABS.includes(sp.status as VendorStatus) ? sp.status : "PENDING") as VendorStatus | "ALL";
  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  const [vendors, counts] = await Promise.all([
    db.vendor.findMany({
      where: {
        ...(status === "ALL" ? {} : { status }),
        ...(q ? { OR: [{ kitchenName: { contains: q, mode: "insensitive" } }, { cookName: { contains: q, mode: "insensitive" } }, { phone: { contains: q } }] } : {}),
      },
      orderBy: { createdAt: status === "PENDING" ? "asc" : "desc" },
      include: { city: true },
      take: 200,
    }),
    db.vendor.groupBy({ by: ["status"], _count: true }),
  ]);
  return (
    <>
      <PageHeader title="Kitchens" description="Approve new kitchens, and suspend or reactivate existing ones." />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {TABS.map((t) => (
          <Link key={t} href={`/admin/vendors?status=${t}`} className={cn("rounded-full px-4 py-1.5 text-sm font-semibold", t === status ? "bg-ink text-white" : "bg-white text-muted ring-1 ring-line")}>
            {t === "ALL" ? "All" : t.charAt(0) + t.slice(1).toLowerCase()} {t !== "ALL" && <span className="opacity-70">({counts.find((c) => c.status === t)?._count ?? 0})</span>}
          </Link>
        ))}
        <form className="ml-auto"><input type="hidden" name="status" value={status} /><input name="q" defaultValue={q} placeholder="Search name or phone" className="field h-9 w-56" /></form>
      </div>
      {vendors.length === 0 ? <EmptyState title="Nothing here" icon={ChefHat} /> : (
        <div className="card overflow-x-auto">
          <table className="rtable w-full min-w-[640px] text-sm">
            <thead className="border-b border-line text-left text-xs uppercase tracking-wider text-muted">
              <tr><th className="p-3">Kitchen</th><th>City</th><th>Phone</th><th>Applied</th><th>Status</th><th /></tr>
            </thead>
            <tbody className="divide-y divide-line">
              {vendors.map((v) => (
                <tr key={v.id}>
                  <td className="p-3"><span className="font-semibold">{v.kitchenName}</span><span className="block text-xs text-muted">{v.cookName}</span></td>
                  <td data-label="City">{v.city.name}</td>
                  <td data-label="Phone">{v.phone}</td>
                  <td data-label="Applied" className="text-muted">{formatDate(v.createdAt)}</td>
                  <td data-label="Status"><Pill tone={VENDOR_TONE[v.status]}>{v.status.toLowerCase()}</Pill></td>
                  <td className="pr-3 text-right"><Link href={`/admin/vendors/${v.id}`} className="font-semibold text-brand hover:underline">Open →</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
