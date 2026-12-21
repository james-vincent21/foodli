"use client";

import { useState } from "react";
import { ActionButton } from "@/components/ui/action-button";
import { Pill } from "@/components/ui/bits";
import { deleteAddressAction } from "@/server/actions/customer";
import { AddressForm, type AddressValue, type CityOption } from "./address-form";

type Address = AddressValue & { zone: { cityId: string; name: string; city: { name: string } } };

export function AddressList({ addresses, cities, defaults }: { addresses: Address[]; cities: CityOption[]; defaults: { recipient: string; phone?: string } }) {
  const [editing, setEditing] = useState<string | null>(addresses.length === 0 ? "new" : null);
  return (
    <div className="space-y-3">
      {addresses.map((a) =>
        editing === a.id ? (
          <div key={a.id} className="rounded-xl border border-line p-4">
            <AddressForm cities={cities} address={a} onSaved={() => setEditing(null)} />
          </div>
        ) : (
          <div key={a.id} className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-line p-4 text-sm">
            <div>
              <p className="font-semibold">{a.label} {a.isDefault && <Pill>Default</Pill>}</p>
              <p className="mt-1 text-muted">{a.recipient} · {a.phone}</p>
              <p className="text-muted">{a.line1}, {a.zone.name}, {a.zone.city.name}</p>
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={() => setEditing(a.id)} className="text-sm font-medium text-brand hover:underline">Edit</button>
              <ActionButton action={deleteAddressAction.bind(null, a.id)} confirm="Delete this address?" variant="ghost">Delete</ActionButton>
            </div>
          </div>
        ),
      )}
      {editing === "new" ? (
        <div className="rounded-xl border border-dashed border-line p-4">
          <AddressForm cities={cities} defaults={defaults} onSaved={() => setEditing(null)} />
        </div>
      ) : (
        <button type="button" onClick={() => setEditing("new")} className="text-sm font-semibold text-brand hover:underline">+ Add an address</button>
      )}
    </div>
  );
}
