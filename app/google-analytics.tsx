import { connection } from "next/server";
import Script from "next/script";
import { isGaId, readServerGaId } from "@/lib/analytics-id";
import GaPageviews from "./ga-pageviews";

export default async function GoogleAnalytics() {
  await connection();
  const id = readServerGaId();
  if (!isGaId(id)) {
    return null;
  }

  return (
    <>
      <Script id="ga4-id" strategy="beforeInteractive">
        {`window.__GA_MEASUREMENT_ID = ${JSON.stringify(id)};`}
      </Script>
      <Script
        src={`https://www.googletagmanager.com/gtag/js?id=${id}`}
        strategy="afterInteractive"
      />
      <Script id="ga4-init" strategy="afterInteractive">
        {`window.dataLayer = window.dataLayer || [];
window.gtag = function gtag(){window.dataLayer.push(arguments);};
window.gtag('js', new Date());
window.gtag('config', ${JSON.stringify(id)}, {
  send_page_view: true,
  debug_mode: location.hostname === 'localhost' || location.hostname === '127.0.0.1'
});`}
      </Script>
      <GaPageviews />
    </>
  );
}
