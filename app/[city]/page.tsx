import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { loadCityPageAreas } from "@/lib/city-page-roasters";
import { cityPageBySlug, SITE_URL } from "@/lib/city-pages";
import CityRoasters from "./city-roasters";

// Roasters live in the runtime cache volume, which the build cannot read.
export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: PageProps<"/[city]">): Promise<Metadata> {
  const found = cityPageBySlug((await params).city);
  if (!found) {
    return {};
  }
  const { page } = found;
  const title = `Local Coffee Roasters in ${page.displayName} · find ur coffee`;
  const description = `Browse local coffee roasters in ${page.displayName} by neighborhood, see their whole bean bags, and take a quick survey to find the one that fits your taste.`;
  const url = `${SITE_URL}/${page.slug}`;
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { title, description, url, type: "website" },
  };
}

export default async function CityPage({ params }: PageProps<"/[city]">) {
  const found = cityPageBySlug((await params).city);
  if (!found) {
    notFound();
  }
  const { page, city } = found;
  const areas = await loadCityPageAreas(city);

  return (
    <div className="flex flex-1 justify-center py-16">
      <main className="flex w-full flex-col items-center pb-20">
        <div className="flex w-full max-w-xl flex-col items-center">
          <Link href="/" aria-label="Back to home">
            <Image
              src="/bunny-excited.png"
              alt=""
              width={160}
              height={160}
              priority
              className="h-auto w-36"
            />
          </Link>
          <h1 className="mt-4 px-6 text-center font-display text-3xl font-semibold tracking-wide text-foreground sm:text-4xl">
            {page.displayName.toLowerCase()}
          </h1>
          <p className="mt-4 max-w-md px-6 text-center text-base leading-relaxed text-foreground/55">
            here are all available local coffee roasters in{" "}
            {page.displayName.toLowerCase()}
          </p>
          <CityRoasters areas={areas} city={city} />
        </div>
      </main>
    </div>
  );
}
