"use client";

import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, House } from "lucide-react";

type City = { slug: string; name: string };

export function CitySelect({ cities }: { cities: City[] }) {
  const [value, setValue] = useState("");
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const selected = cities.find((city) => city.slug === value);

  useEffect(() => {
    function onPointerDown(event: PointerEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  const options = [{ slug: "", name: "All cities" }, ...cities];

  return (
    <div ref={rootRef} className="relative z-20 w-full sm:w-auto sm:shrink-0">
      <input type="hidden" name="city" value={value} />
      <button
        type="button"
        id="city"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((shown) => !shown)}
        className="flex h-12 w-full items-center justify-between gap-5 rounded-xl bg-brand-soft px-4 text-left text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-brand/40 sm:min-w-40"
      >
        <span className="flex items-center gap-2.5">
          <House aria-hidden className="size-5 text-brand" />
          {selected?.name ?? "All cities"}
        </span>
        <ChevronDown aria-hidden className={`size-4 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <ul role="listbox" aria-labelledby="city" className="absolute left-0 top-[calc(100%+0.5rem)] z-50 max-h-60 w-full min-w-48 overflow-y-auto rounded-xl border border-line bg-white p-1.5 text-sm shadow-xl">
          {options.map((city) => {
            const active = city.slug === value;
            return (
              <li key={city.slug} role="option" aria-selected={active}>
                <button
                  type="button"
                  onClick={() => { setValue(city.slug); setOpen(false); }}
                  className={`flex min-h-10 w-full items-center justify-between rounded-lg px-3 text-left ${active ? "bg-brand text-white" : "hover:bg-brand-soft"}`}
                >
                  {city.name}
                  {active && <Check aria-hidden className="size-4" />}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
