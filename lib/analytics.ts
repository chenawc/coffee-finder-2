import { GA_MEASUREMENT_ID, isGaId } from "@/lib/analytics-id";
import { loadCity, loadTasteProfile } from "@/lib/storage";

export { GA_MEASUREMENT_ID, isGaId };

type EventValue = string | number | boolean;
type EventParams = Record<string, EventValue | undefined>;

function clientGaId() {
  if (typeof window === "undefined") {
    return "";
  }
  return window.__GA_MEASUREMENT_ID || GA_MEASUREMENT_ID;
}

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

let lastPageViewKey = "";
let lastPageViewAt = 0;

export function trackPageView(path: string) {
  const id = clientGaId();
  if (!isGaId(id)) {
    return;
  }
  const key = `${path}|${window.location.href}`;
  const now = Date.now();
  if (key === lastPageViewKey && now - lastPageViewAt < 1000) {
    return;
  }
  lastPageViewKey = key;
  lastPageViewAt = now;
  gtag("event", "page_view", {
    page_path: path,
    page_location: window.location.href,
    page_title: document.title,
    send_to: id,
    debug_mode:
      window.location.hostname === "localhost" ||
      window.location.hostname === "127.0.0.1",
  });
}

export function trackEvent(name: string, params?: EventParams) {
  if (!isGaId(clientGaId())) {
    return;
  }
  gtag("event", name, {
    ...sessionContext(),
    ...params,
    debug_mode:
      window.location.hostname === "localhost" ||
      window.location.hostname === "127.0.0.1",
  });
}

export function trackRoasterClick({
  linkType,
  list,
  roasterName,
  url,
  productName,
  city,
}: {
  linkType: "buy" | "maps" | "site";
  list: "bags" | "leftover" | "directory";
  roasterName: string;
  url: string;
  productName?: string;
  /** City of the page itself; defaults to the city the visitor picked. */
  city?: string;
}) {
  trackEvent("roaster_click", {
    link_type: linkType,
    list,
    roaster_name: roasterName,
    product_name: productName,
    link_url: url,
    ...(city ? { city } : {}),
  });
}

export function trackAdsOutboundClick() {
  if (typeof window === "undefined" || typeof window.gtag !== "function") {
    return false;
  }
  window.gtag("event", "conversion_event_outbound_click", {
    event_callback: () => {},
    event_timeout: 2000,
  });
  return false;
}

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
    __GA_MEASUREMENT_ID?: string;
  }
}
