import { HeroScene } from "@/components/landing/hero-scene";
import { Logo } from "@/components/ui/logo";

/** Red side panel with the animated delivery scene, used by the modal and the /login page. */
export function AuthAside({ idPrefix = "auth" }: { idPrefix?: string }) {
  return (
    <div className="relative flex h-full flex-col justify-between gap-8 overflow-hidden p-8 text-white">
      <div className="pointer-events-none absolute -bottom-24 -right-24 size-72 rounded-full bg-white/10" />
      <Logo tone="inverse" className="relative h-10" />
      <HeroScene idPrefix={idPrefix} className="relative mx-auto max-w-lg rounded-[2rem] shadow-2xl shadow-red-950/30" />
      <div className="relative">
        <p className="font-display text-2xl font-semibold leading-snug">Home-cooked food, one tap away.</p>
        <p className="mt-2 text-sm text-red-50/90">From a home kitchen near you to your door, tracked all the way.</p>
      </div>
    </div>
  );
}
