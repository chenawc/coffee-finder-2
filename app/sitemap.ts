import type { MetadataRoute } from "next";
import { CITY_PAGES, SITE_URL } from "@/lib/city-pages";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: `${SITE_URL}/` },
    ...CITY_PAGES.map((page) => ({ url: `${SITE_URL}/${page.slug}` })),
  ];
}
