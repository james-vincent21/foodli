"use client";

import { FoodIcon } from "@/components/ui/icons";
import { useState } from "react";
import { ActionForm, Field, SubmitButton } from "@/components/ui/form";
import { applyAction, updateProfileAction } from "@/server/actions/vendor";

type City = { id: string; name: string; zones: { id: string; name: string }[] };
type Cuisine = { id: string; name: string; icon: string };

export type ProfileDefaults = {
  kitchenName: string;
  cookName: string;
  phone: string;
  email: string;
  bio: string;
  story: string;
  address: string;
  postcode: string;
  cityId: string;
  cuisineIds: string[];
  zoneIds: string[];
  coverImage?: string | null;
  photos?: { stored: string; url: string }[];
};

/** Kitchen details. "apply" adds the ID upload and sends an application; "edit" saves the profile. */
export function VendorProfileForm({
  mode,
  cities,
  cuisines,
  defaults,
}: {
  mode: "apply" | "edit";
  cities: City[];
  cuisines: Cuisine[];
  defaults: Partial<ProfileDefaults>;
}) {
  const [cityId, setCityId] = useState(defaults.cityId ?? cities[0]?.id ?? "");
  const zones = cities.find((c) => c.id === cityId)?.zones ?? [];

  return (
    <ActionForm action={mode === "apply" ? applyAction : updateProfileAction} className="space-y-8">
      <fieldset className="grid gap-4 sm:grid-cols-2">
        <legend className="mb-3 font-display text-lg font-semibold">Your kitchen</legend>
        <Field label="Kitchen name">
          <input name="kitchenName" required defaultValue={defaults.kitchenName} placeholder="e.g. Nani's Kitchen" className="field" />
        </Field>
        <Field label="Your name">
          <input name="cookName" required defaultValue={defaults.cookName} className="field" autoComplete="name" />
        </Field>
        <Field label="Mobile number" hint="For new-order SMS and calls from our delivery team.">
          <input name="phone" required defaultValue={defaults.phone} placeholder="07700 900123" inputMode="tel" className="field" />
        </Field>
        <Field label="Email (optional)">
          <input name="email" type="email" defaultValue={defaults.email} className="field" />
        </Field>
        <Field label="Short tagline" hint="Shown on your kitchen card. Up to 160 characters." className="sm:col-span-2">
          <input name="bio" maxLength={160} defaultValue={defaults.bio} placeholder="Everyday Bengali home meals" className="field" />
        </Field>
        <Field label="Your kitchen story" hint="Who you are, where your recipes come from, what makes your food special." className="sm:col-span-2">
          <textarea name="story" rows={5} maxLength={3000} defaultValue={defaults.story} className="field" />
        </Field>
      </fieldset>

      <fieldset>
        <legend className="mb-3 font-display text-lg font-semibold">Cuisines</legend>
        <div className="flex flex-wrap gap-2">
          {cuisines.map((c) => (
            <label key={c.id} className="cursor-pointer">
              <input type="checkbox" name="cuisineIds" value={c.id} defaultChecked={defaults.cuisineIds?.includes(c.id)} className="peer sr-only" />
              <span className="inline-flex items-center gap-1.5 rounded-full border border-line px-3 py-1.5 text-sm peer-checked:border-brand peer-checked:bg-brand peer-checked:text-white peer-focus-visible:ring-2 peer-focus-visible:ring-brand/40">
                <FoodIcon name={c.icon} className="size-4" /> {c.name}
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className="grid gap-4 sm:grid-cols-2">
        <legend className="mb-3 font-display text-lg font-semibold">Where you cook and deliver</legend>
        <Field label="City">
          <select name="cityId" value={cityId} onChange={(e) => setCityId(e.target.value)} className="field">
            {cities.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </Field>
        <Field label="Kitchen address" hint="Only our delivery team sees this.">
          <input name="address" required defaultValue={defaults.address} placeholder="House, road, area" className="field" />
        </Field>
        <Field label="Postcode" hint="Your kitchen's exact postcode: the nearest rider to it collects your food.">
          <input name="postcode" required defaultValue={defaults.postcode} placeholder="e.g. E1 1BB" maxLength={10} className="field uppercase" autoComplete="postal-code" />
        </Field>
        <div className="sm:col-span-2">
          <p className="label">Zones you can serve</p>
          <div className="flex flex-wrap gap-2" key={cityId}>
            {zones.map((z) => (
              <label key={z.id} className="cursor-pointer">
                <input type="checkbox" name="zoneIds" value={z.id} defaultChecked={defaults.zoneIds?.includes(z.id)} className="peer sr-only" />
                <span className="inline-block rounded-full border border-line px-3 py-1.5 text-sm peer-checked:border-brand peer-checked:bg-brand-soft peer-checked:font-semibold peer-checked:text-brand-deep peer-focus-visible:ring-2 peer-focus-visible:ring-brand/40">
                  {z.name}
                </span>
              </label>
            ))}
          </div>
        </div>
      </fieldset>

      {mode === "edit" ? (
        <fieldset className="grid gap-4 sm:grid-cols-2">
          <legend className="mb-3 font-display text-lg font-semibold">Photos</legend>
          <Field label="Cover photo" hint="JPG, PNG or WebP, up to 5 MB. Shown at the top of your page.">
            {defaults.coverImage && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={defaults.coverImage} alt="" className="mb-2 h-28 w-full rounded-xl object-cover" />
            )}
            <input type="file" name="cover" accept="image/jpeg,image/png,image/webp" className="field pt-2" />
          </Field>
          <Field label="Kitchen photos (up to 8)" hint="Your kitchen, your cooking, your dishes.">
            <input type="file" name="photos" multiple accept="image/jpeg,image/png,image/webp" className="field pt-2" />
          </Field>
          {defaults.photos && defaults.photos.length > 0 && (
            <div className="grid grid-cols-4 gap-2 sm:col-span-2">
              {defaults.photos.map((p) => (
                <label key={p.stored} className="relative block">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={p.url} alt="" className="aspect-square w-full rounded-xl object-cover" />
                  <span className="absolute bottom-1 left-1 flex items-center gap-1 rounded-full bg-white/90 px-2 py-0.5 text-xs">
                    <input type="checkbox" name="removePhoto" value={p.stored} className="accent-brand" /> Remove
                  </span>
                </label>
              ))}
            </div>
          )}
        </fieldset>
      ) : (
        <fieldset>
          <legend className="mb-3 font-display text-lg font-semibold">Verification</legend>
          <Field label="NID, trade licence or food licence" hint="Photo or PDF, up to 8 MB. Kept private: only the foodli team can see it.">
            <input type="file" name="idDocument" required accept="image/jpeg,image/png,image/webp,application/pdf" className="field pt-2" />
          </Field>
        </fieldset>
      )}

      <SubmitButton size="lg" pendingText={mode === "apply" ? "Sending application…" : "Saving…"}>
        {mode === "apply" ? "Send application" : "Save profile"}
      </SubmitButton>
    </ActionForm>
  );
}
