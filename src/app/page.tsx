import { AppTeaser } from "@/components/landing/app-teaser";
import { Cuisines } from "@/components/landing/cuisines";
import { CustomerReviews } from "@/components/landing/customer-reviews";
import { CityKitchens, FeaturedKitchens } from "@/components/landing/featured-kitchens";
import { ForCooks } from "@/components/landing/for-cooks";
import { Hero } from "@/components/landing/hero";
import { HowItWorks } from "@/components/landing/how-it-works";
import { Perks } from "@/components/landing/perks";
import { SiteFooter } from "@/components/landing/site-footer";
import { SiteHeader } from "@/components/landing/site-header";
import { Preloader } from "@/components/preloader/preloader";

export default function HomePage({ searchParams }: PageProps<"/">) {
  return (
    <>
      <Preloader />
      <SiteHeader />
      <main className="flex-1">
        <Hero />
        <Cuisines />
        <FeaturedKitchens />
        <CityKitchens searchParams={searchParams} />
        <HowItWorks />
        <CustomerReviews />
        <Perks />
        <ForCooks />
        <AppTeaser />
      </main>
      <SiteFooter />
    </>
  );
}
