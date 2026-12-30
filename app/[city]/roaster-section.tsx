"use client";

import Image from "next/image";
import { useState } from "react";
import { trackAdsOutboundClick, trackRoasterClick } from "@/lib/analytics";
import type { City, CoffeeRecommendation, LocalDirectoryRoaster } from "@/lib/types";

function buyLabel(source: CoffeeRecommendation["source"]) {
  if (source === "in_store") {
    return "find this roaster";
  }
  if (source === "website") {
    return "see the bag";
  }
  return "buy this bag";
}

function mapsUrl(
  name: string,
  location: string | null,
  cityLabel: string | null,
) {
  const query = [name, location || cityLabel].filter(Boolean).join(" ");
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

function handleOutboundButtonClick(track: () => void) {
  track();
  trackAdsOutboundClick();
}

function plainText(value: string) {
  return value.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}

function BagCard({
  rec,
  cityName,
}: {
  rec: CoffeeRecommendation;
  cityName: string;
}) {
  const [imageFailed, setImageFailed] = useState(false);
  const showImage = rec.imageUrl && !imageFailed;

  return (
    <article className="w-52 shrink-0 snap-start sm:w-56">
      <div className="overflow-hidden rounded-2xl border border-[#2c1810]/10 bg-white/70 shadow-sm">
        <div className="flex aspect-square items-center justify-center bg-cream">
          {showImage ? (
            // Product photos come from many roaster CDNs.
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={rec.imageUrl ?? ""}
              alt={`${rec.productName} bag from ${rec.roasterName}`}
              loading="lazy"
              className="h-full w-full object-contain p-4"
              onError={() => setImageFailed(true)}
            />
          ) : (
            <Image
              src="/bunny-excited.png"
              alt=""
              width={160}
              height={160}
              className="h-auto w-20 opacity-80"
            />
          )}
        </div>
      </div>
      <div className="mt-3 text-left">
        <h4 className="font-display text-lg font-semibold leading-snug tracking-wide text-foreground">
          {rec.productName}
        </h4>
        {plainText(rec.description) ? (
          <p className="mt-2 line-clamp-3 text-sm leading-5 text-foreground/80">
            {plainText(rec.description)}
          </p>
        ) : null}
        <a
          href={rec.buyUrl}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() =>
            handleOutboundButtonClick(() =>
              trackRoasterClick({
                linkType: "buy",
                list: "directory",
                roasterName: rec.roasterName,
                productName: rec.productName,
                url: rec.buyUrl,
                city: cityName,
              }),
            )
          }
          className="mt-3 inline-flex rounded-full bg-terracotta px-3.5 py-1.5 font-sans text-xs font-semibold text-cream shadow-sm transition-colors hover:bg-terracotta-hover"
        >
          {buyLabel(rec.source)}
        </a>
      </div>
    </article>
  );
}

export default function RoasterSection({
  roaster,
  city,
}: {
  roaster: LocalDirectoryRoaster;
  city: City;
}) {
  const websiteUrl =
    roaster.websiteUrl ||
    roaster.bags.find((bag) => bag.websiteUrl)?.websiteUrl ||
    null;
  const mapsHref = mapsUrl(roaster.roasterName, roaster.location, city.label);
  const locationLabel = [
    roaster.location,
    roaster.distanceMiles != null
      ? `${roaster.distanceMiles.toFixed(1)} mi`
      : null,
  ]
    .filter(Boolean)
    .join(" · ");
  const name = (
    <h3 className="font-sans text-sm font-semibold uppercase tracking-[0.18em] text-terracotta">
      {roaster.roasterName}
    </h3>
  );

  return (
    <section className="w-full">
      <div className="px-6 text-left">
        {websiteUrl ? (
          <a
            href={websiteUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() =>
              trackRoasterClick({
                linkType: "site",
                list: "directory",
                roasterName: roaster.roasterName,
                url: websiteUrl,
                city: city.name,
              })
            }
            className="block underline decoration-terracotta/40 underline-offset-4 transition-colors hover:text-terracotta hover:decoration-terracotta"
          >
            {name}
          </a>
        ) : (
          name
        )}
        {locationLabel ? (
          <a
            href={mapsHref}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() =>
              handleOutboundButtonClick(() =>
                trackRoasterClick({
                  linkType: "maps",
                  list: "directory",
                  roasterName: roaster.roasterName,
                  url: mapsHref,
                  city: city.name,
                }),
              )
            }
            className="mt-1 block text-sm text-foreground/55 underline decoration-foreground/20 underline-offset-4 transition-colors hover:text-terracotta hover:decoration-terracotta"
          >
            {locationLabel}
          </a>
        ) : null}
      </div>
      <div className="mt-4 flex gap-4 overflow-x-auto px-6 pb-3 [scrollbar-width:thin] snap-x snap-mandatory">
        {roaster.bags.map((bag) => (
          <BagCard key={bag.id} rec={bag} cityName={city.name} />
        ))}
      </div>
    </section>
  );
}
