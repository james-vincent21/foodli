"use client";

import { useState } from "react";
import { ActionForm, Field, SubmitButton } from "@/components/ui/form";
import { formatMoney } from "@/lib/money";
import { saveAddressAction } from "@/server/actions/customer";

export type CityOption = { id: string; name: string; zones: { id: string; name: string; deliveryFee: number }[] };
export type AddressValue = {
  id: string;
  label: string;
  recipient: string;
  phone: string;
  line1: string;
  postcode: string | null;
  notes: string | null;
  zoneId: string;
  isDefault: boolean;
  zone: { cityId: string };
};

export function AddressForm({
  cities,
  address,
  defaults,
  onSaved,
}: {
  cities: CityOption[];
  address?: AddressValue;
  defaults?: { recipient?: string; phone?: string };
  onSaved?: () => void;
}) {
  const [cityId, setCityId] = useState(address?.zone.cityId ?? cities[0]?.id ?? "");
  const zones = cities.find((c) => c.id === cityId)?.zones ?? [];

  return (
    <ActionForm action={saveAddressAction} onSuccess={onSaved} resetOnSuccess={!address} className="grid gap-3 sm:grid-cols-2">
      {address && <input type="hidden" name="id" value={address.id} />}
      <Field label="Label">
        <input name="label" defaultValue={address?.label ?? "Home"} placeholder="Home, Office…" className="field" />
      </Field>
      <Field label="Recipient name">
        <input name="recipient" required defaultValue={address?.recipient ?? defaults?.recipient} className="field" autoComplete="name" />
      </Field>
      <Field label="Mobile number" hint="The delivery team calls this number.">
        <input name="phone" required defaultValue={address?.phone ?? defaults?.phone} placeholder="07700 900123" className="field" inputMode="tel" autoComplete="tel" />
      </Field>
      <Field label="City">
        <select value={cityId} onChange={(e) => setCityId(e.target.value)} className="field">
          {cities.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </Field>
      <Field label="Zone" hint="Your zone sets the delivery fee.">
        <select name="zoneId" required defaultValue={address?.zoneId} key={cityId} className="field">
          {zones.map((z) => <option key={z.id} value={z.id}>{z.name} (delivery {formatMoney(z.deliveryFee)})</option>)}
        </select>
      </Field>
      <Field label="Address">
        <input name="line1" required defaultValue={address?.line1} placeholder="House, road, area" className="field" autoComplete="street-address" />
      </Field>
      <Field label="Postcode" hint="Helps the rider find you.">
        <input name="postcode" defaultValue={address?.postcode ?? ""} placeholder="e.g. E1 1BB" maxLength={80} className="field" autoComplete="postal-code" />
      </Field>
      <Field label="Directions for the rider (optional)" className="sm:col-span-2">
        <input name="notes" defaultValue={address?.notes ?? ""} placeholder="Gate colour, floor, landmark…" className="field" />
      </Field>
      <label className="flex items-center gap-2 text-sm sm:col-span-2">
        <input type="checkbox" name="isDefault" defaultChecked={address?.isDefault} className="size-4 accent-brand" /> Use as my default address
      </label>
      <div className="sm:col-span-2">
        <SubmitButton>Save address</SubmitButton>
      </div>
    </ActionForm>
  );
}
