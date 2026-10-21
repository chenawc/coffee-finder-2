import { GA_MEASUREMENT_ID, isGaId } from "@/lib/analytics-id";
import { loadCity, loadTasteProfile } from "@/lib/storage";

export { GA_MEASUREMENT_ID, isGaId };

type EventValue = string | number | boolean;
type EventParams = Record<string, EventValue | undefined>;

function gtag(...args: unknown[]) {
  if (typeof window === "undefined" || typeof window.gtag !== "function") {
    return;
  }
  window.gtag(...args);
}

function sessionContext(): EventParams {
  const city = loadCity();
  const profile = loadTasteProfile();
  return {
    city: city?.name,
    flavor: profile?.flavor,
    brew_method: profile?.brewMethod,
    milk: profile?.milk,
    adventure: profile?.adventure,
  };
}

export function trackPageView(path: string) {
  if (!isGaId(GA_MEASUREMENT_ID)) {
    return;
  }
  gtag("event", "page_view", {
    page_path: path,
    page_location: window.location.href,
    page_title: document.title,
  });
}

export function trackEvent(name: string, params?: EventParams) {
  if (!isGaId(GA_MEASUREMENT_ID)) {
    return;
  }
  gtag("event", name, {
    ...sessionContext(),
    ...params,
  });
}

export function trackRoasterClick({
  linkType,
  list,
  roasterName,
  url,
  productName,
}: {
  linkType: "buy" | "maps" | "site";
  list: "bags" | "leftover";
  roasterName: string;
  url: string;
  productName?: string;
}) {
  trackEvent("roaster_click", {
    link_type: linkType,
    list,
    roaster_name: roasterName,
    product_name: productName,
    link_url: url,
  });
}

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}
