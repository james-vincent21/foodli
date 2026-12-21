import { SiteFooter } from "@/components/landing/site-footer";
import { SiteHeader } from "@/components/landing/site-header";
import { ButtonLink } from "@/components/ui/button";
import { Container } from "@/components/ui/container";

export default function NotFound() {
  return (
    <>
      <SiteHeader />
      <main className="flex-1">
        <Container className="flex flex-col items-center py-24 text-center">
          <p className="text-flame font-display text-7xl font-extrabold">404</p>
          <h1 className="mt-4 font-display text-2xl font-semibold">This page isn’t on the menu</h1>
          <p className="mt-2 text-muted">The link may be old, or the kitchen may have moved.</p>
          <ButtonLink href="/search" className="mt-8">Find home kitchens</ButtonLink>
        </Container>
      </main>
      <SiteFooter />
    </>
  );
}
