import { Container } from "@/components/ui/container";
import { perks } from "@/lib/landing-data";

export function Perks() {
  return (
    <section className="py-20">
      <Container className="grid gap-6 md:grid-cols-3">
        {perks.map((p) => (
          <div key={p.title} className="rounded-3xl border border-line bg-white p-7">
            <span className="mb-4 block h-1 w-10 rounded-full bg-brand" aria-hidden />
            <h3 className="font-display text-xl font-semibold">{p.title}</h3>
            <p className="mt-2 text-sm leading-relaxed text-muted">{p.body}</p>
          </div>
        ))}
      </Container>
    </section>
  );
}
