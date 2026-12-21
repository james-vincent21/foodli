"use client";

import { useState, useTransition } from "react";
import { deliveryNoteAction } from "@/server/actions/delivery";

export function DeliveryNote({ partId, initial }: { partId: string; initial: string }) {
  const [value, setValue] = useState(initial);
  const [saved, setSaved] = useState(false);
  const [pending, start] = useTransition();
  return (
    <div className="mt-3">
      <textarea
        value={value}
        onChange={(e) => { setValue(e.target.value); setSaved(false); }}
        rows={2}
        placeholder="Notes: who you called, pickup time, gate code…"
        className="field text-sm"
      />
      <button
        type="button"
        disabled={pending}
        onClick={() => start(async () => { const r = await deliveryNoteAction(partId, value); setSaved(r.ok); })}
        className="mt-1 text-xs font-semibold text-brand"
      >
        {pending ? "Saving…" : saved ? "Saved" : "Save note"}
      </button>
    </div>
  );
}
