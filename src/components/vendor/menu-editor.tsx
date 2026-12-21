"use client";

import { X } from "lucide-react";
import { DishPhoto } from "./dish-photo";
import { useState, useTransition } from "react";
import { ActionButton } from "@/components/ui/action-button";
import { Pill } from "@/components/ui/bits";
import { ActionForm, Field, SubmitButton } from "@/components/ui/form";
import { cn } from "@/lib/cn";
import { currencySymbol, formatMoney } from "@/lib/money";
import { addCategoryAction, archiveItemAction, deleteCategoryAction, saveMenuItemAction, toggleItemAction } from "@/server/actions/vendor";

type Category = { id: string; name: string };
type Item = {
  id: string;
  name: string;
  description: string;
  price: number;
  image: string | null;
  categoryId: string | null;
  isAvailable: boolean;
  dailyLimit: number | null;
  usedToday: number;
};

export function MenuEditor({ categories, items }: { categories: Category[]; items: Item[] }) {
  const [editing, setEditing] = useState<string | null>(items.length === 0 ? "new" : null);
  const groups = [...categories.map((c) => ({ ...c, items: items.filter((i) => i.categoryId === c.id) })), { id: "", name: "Uncategorised", items: items.filter((i) => !i.categoryId) }].filter(
    (g) => g.id || g.items.length,
  );

  return (
    <div className="grid gap-6 xl:grid-cols-[1fr_300px]">
      <div className="space-y-6">
        {editing === "new" ? (
          <div className="card p-5">
            <h2 className="mb-4 font-display text-lg font-semibold">New dish</h2>
            <ItemForm categories={categories} onDone={() => setEditing(null)} />
          </div>
        ) : (
          <button type="button" onClick={() => setEditing("new")} className="w-full rounded-2xl border-2 border-dashed border-line py-4 text-sm font-semibold text-brand hover:border-brand/40">
            + Add a dish
          </button>
        )}

        {groups.map((g) => (
          <section key={g.id || "none"}>
            <h2 className="mb-2 font-display text-lg font-semibold">{g.name}</h2>
            {g.items.length === 0 && <p className="text-sm text-muted">No dishes in this category yet.</p>}
            <ul className="space-y-3">
              {g.items.map((item) =>
                editing === item.id ? (
                  <li key={item.id} className="card p-5">
                    <ItemForm item={item} categories={categories} onDone={() => setEditing(null)} />
                  </li>
                ) : (
                  <li key={item.id} className={cn("card flex flex-wrap items-center gap-4 p-4", !item.isAvailable && "opacity-70")}>
                    <DishPhoto itemId={item.id} image={item.image} name={item.name} />
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold">{item.name}</p>
                      <p className="text-sm text-muted">{formatMoney(item.price)}</p>
                      <p className="mt-1 flex flex-wrap gap-1.5">
                        {item.dailyLimit != null ? (
                          <Pill tone={item.usedToday >= item.dailyLimit ? "zinc" : "amber"}>
                            {Math.max(item.dailyLimit - item.usedToday, 0)} of {item.dailyLimit} left today
                          </Pill>
                        ) : (
                          <Pill>No daily limit</Pill>
                        )}
                      </p>
                    </div>
                    <AvailableSwitch id={item.id} on={item.isAvailable} />
                    <button type="button" onClick={() => setEditing(item.id)} className="text-sm font-semibold text-brand hover:underline">Edit</button>
                    <ActionButton action={archiveItemAction.bind(null, item.id)} confirm={`Remove "${item.name}" from your menu?`} variant="ghost">Remove</ActionButton>
                  </li>
                ),
              )}
            </ul>
          </section>
        ))}
      </div>

      <aside className="card h-fit p-5">
        <h2 className="font-display text-lg font-semibold">Categories</h2>
        <p className="mt-1 text-sm text-muted">Group dishes on your page, e.g. Mains, Sides, Desserts.</p>
        <ul className="mt-3 space-y-1">
          {categories.map((c) => (
            <li key={c.id} className="flex items-center justify-between rounded-lg px-2 py-1 text-sm hover:bg-brand-soft">
              {c.name}
              <ActionButton action={deleteCategoryAction.bind(null, c.id)} confirm={`Delete "${c.name}"? Its dishes stay on your menu.`} variant="ghost" className="h-7 px-2"><X aria-hidden className="size-4" /><span className="sr-only">Delete {c.name}</span></ActionButton>
            </li>
          ))}
        </ul>
        <ActionForm action={addCategoryAction} resetOnSuccess className="mt-3 flex gap-2">
          <input name="name" required placeholder="New category" className="field h-10" />
          <SubmitButton size="sm" pendingText="…">Add</SubmitButton>
        </ActionForm>
      </aside>
    </div>
  );
}

function AvailableSwitch({ id, on }: { id: string; on: boolean }) {
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      disabled={pending}
      onClick={() => start(async () => void (await toggleItemAction(id, !on)))}
      className={cn("rounded-full px-3 py-1.5 text-xs font-semibold", on ? "bg-emerald-100 text-emerald-800" : "bg-zinc-200 text-zinc-700")}
    >
      {pending ? "…" : on ? "Available" : "Switched off"}
    </button>
  );
}

function ItemForm({ item, categories, onDone }: { item?: Item; categories: Category[]; onDone: () => void }) {
  return (
    <ActionForm action={saveMenuItemAction} onSuccess={onDone} className="grid gap-4 sm:grid-cols-2">
      {item && <input type="hidden" name="id" value={item.id} />}
      <Field label="Dish name">
        <input name="name" required defaultValue={item?.name} className="field" />
      </Field>
      <Field label={`Price (${currencySymbol()})`}>
        <input name="price" required type="number" min={1} step="0.01" defaultValue={item ? item.price / 100 : undefined} className="field" />
      </Field>
      <Field label="Description" className="sm:col-span-2">
        <textarea name="description" rows={2} maxLength={400} defaultValue={item?.description} placeholder="What's in it, portion size, spice level…" className="field" />
      </Field>
      <Field label="Category">
        <select name="categoryId" defaultValue={item?.categoryId ?? ""} className="field">
          <option value="">No category</option>
          {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </Field>
      <Field label="Daily portion limit" hint="Leave empty for no limit.">
        <input name="dailyLimit" type="number" min={1} defaultValue={item?.dailyLimit ?? ""} className="field" />
      </Field>
      <Field label="Photo" hint="JPG, PNG or WebP, up to 5 MB.">
        <input name="image" type="file" accept="image/jpeg,image/png,image/webp" className="field pt-2" />
      </Field>
      <div className="flex flex-col justify-end gap-2 text-sm">
        <label className="flex items-center gap-2"><input type="checkbox" name="isAvailable" defaultChecked={item?.isAvailable ?? true} className="size-4 accent-brand" /> Available to order</label>
        {item?.image && <label className="flex items-center gap-2"><input type="checkbox" name="removeImage" className="size-4 accent-brand" /> Remove current photo</label>}
      </div>
      <div className="flex gap-2 sm:col-span-2">
        <SubmitButton>{item ? "Save dish" : "Add dish"}</SubmitButton>
        <button type="button" onClick={onDone} className="px-4 text-sm text-muted hover:text-ink">Cancel</button>
      </div>
    </ActionForm>
  );
}
