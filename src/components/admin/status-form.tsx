"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { STATUS_LABEL } from "@/lib/order-status";
import { adminOrderStatusAction } from "@/server/actions/admin";
import type { VendorOrderStatus } from "@/generated/prisma/enums";

/** Manual status correction by admin, with a note that is kept in the order history. */
export function AdminStatusForm({ partId, options }: { partId: string; options: VendorOrderStatus[] }) {
  const [status, setStatus] = useState<VendorOrderStatus | "">("");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  if (options.length === 0) return <p className="text-xs text-muted">This part is closed.</p>;
  return (
    <div className="flex flex-wrap items-end gap-2">
      <label className="text-sm">
        <span className="label">Set status</span>
        <select value={status} onChange={(e) => setStatus(e.target.value as VendorOrderStatus)} className="field h-10 w-48">
          <option value="">Choose…</option>
          {options.map((o) => <option key={o} value={o}>{STATUS_LABEL[o]}</option>)}
        </select>
      </label>
      <label className="min-w-48 flex-1 text-sm">
        <span className="label">Note (kept in history)</span>
        <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Customer asked to cancel by phone" className="field h-10" />
      </label>
      <Button
        size="sm"
        className="h-10"
        disabled={!status || pending}
        onClick={() =>
          start(async () => {
            setError(null);
            if ((status === "CANCELLED" || status === "REJECTED") && !confirm("Cancel this part? If it was paid by card, a refund will be queued.")) return;
            const r = await adminOrderStatusAction(partId, status as VendorOrderStatus, note || undefined);
            if (!r.ok) setError(r.error);
            else { setStatus(""); setNote(""); }
          })
        }
      >
        {pending ? "Saving…" : "Update"}
      </Button>
      {error && <p className="w-full text-sm text-brand-dark">{error}</p>}
    </div>
  );
}
