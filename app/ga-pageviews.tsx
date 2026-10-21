"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { trackPageView } from "@/lib/analytics";

export default function GaPageviews() {
  const pathname = usePathname();

  useEffect(() => {
    if (typeof window.gtag === "function") {
      trackPageView(pathname);
      return;
    }
    const timer = window.setInterval(() => {
      if (typeof window.gtag === "function") {
        trackPageView(pathname);
        window.clearInterval(timer);
      }
    }, 250);
    return () => window.clearInterval(timer);
  }, [pathname]);

  return null;
}
