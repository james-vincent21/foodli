import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { Container } from "@/components/ui/container";
import { getSettings } from "@/server/settings";

export const metadata: Metadata = { title: "Contact us" };

export default function ContactPage() {
  return (
    <Container className="max-w-2xl py-16">
      <h1 className="font-display text-4xl font-bold tracking-tight">Contact us</h1>
      <p className="mt-3 text-muted">Questions about an order, a kitchen, or selling on foodli? We’re here to help.</p>
      <Suspense fallback={<div className="mt-8 h-32 animate-pulse rounded-2xl bg-brand-soft" />}>
        <Details />
      </Suspense>
    </Container>
  );
}

async function Details() {
  await connection();
  const s = await getSettings();
  return (
    <div className="mt-8 grid gap-4 sm:grid-cols-2">
      <a href={`tel:${s.contactPhone.replace(/\s/g, "")}`} className="card p-6 hover:border-brand/40">
        <p className="text-sm text-muted">Call or WhatsApp</p>
        <p className="mt-1 font-display text-xl font-semibold">{s.contactPhone}</p>
      </a>
      <a href={`mailto:${s.contactEmail}`} className="card p-6 hover:border-brand/40">
        <p className="text-sm text-muted">Email</p>
        <p className="mt-1 font-display text-xl font-semibold">{s.contactEmail}</p>
      </a>
    </div>
  );
}
