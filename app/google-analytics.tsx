import { GA_MEASUREMENT_ID } from "@/lib/analytics-id";
import Script from "next/script";
import GaPageviews from "./ga-pageviews";

export default function GoogleAnalytics() {
  const id = GA_MEASUREMENT_ID;

  return (
    <>
      <Script
        src={`https://www.googletagmanager.com/gtag/js?id=${id}`}
        strategy="afterInteractive"
      />
      <Script id="ga-init" strategy="afterInteractive">
        {`
window.__GA_MEASUREMENT_ID = ${JSON.stringify(id)};
window.dataLayer = window.dataLayer || [];
function gtag(){window.dataLayer.push(arguments);}
window.gtag = gtag;
gtag("js", new Date());
gtag("config", ${JSON.stringify(id)}, { send_page_view: false });
        `}
      </Script>
      <GaPageviews />
    </>
  );
}
