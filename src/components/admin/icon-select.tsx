"use client";

import { useEffect, useRef, useState } from "react";
import { FOOD_ICONS, FoodIcon, type FoodIconName } from "@/components/ui/icons";
import { cn } from "@/lib/cn";

/** Picks a cuisine icon. Submits as a hidden input named "icon". */
export function IconSelect({ defaultValue = "utensils", name = "icon" }: { defaultValue?: string; name?: string }) {
  const [value, setValue] = useState(defaultValue);
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <input type="hidden" name={name} value={value} />
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`Icon: ${FOOD_ICONS[value as FoodIconName]?.label ?? "Plate"}`}
        className="grid size-10 place-items-center rounded-xl border border-line bg-cream text-brand transition hover:border-brand"
      >
        <FoodIcon name={value} className="size-5" />
      </button>
      {open && (
        <div role="listbox" className="absolute left-0 top-12 z-30 grid w-64 grid-cols-5 gap-1 rounded-2xl border border-line bg-white p-2 shadow-xl">
          {(Object.keys(FOOD_ICONS) as FoodIconName[]).map((k) => (
            <button
              key={k}
              type="button"
              role="option"
              aria-selected={k === value}
              title={FOOD_ICONS[k].label}
              onClick={() => {
                setValue(k);
                setOpen(false);
              }}
              className={cn("grid size-11 place-items-center rounded-xl transition", k === value ? "bg-brand text-white" : "text-ink hover:bg-cream")}
            >
              <FoodIcon name={k} className="size-5" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
