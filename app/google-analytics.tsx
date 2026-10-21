import GaPageviews from "./ga-pageviews";

export default function GoogleAnalytics() {
  return (
    <>
      <script
        dangerouslySetInnerHTML={{
          __html: `(function(){
  fetch("/api/ga-id").then(function(res){return res.json()}).then(function(data){
    var id = data && data.id;
    if (!id || !/^G-[A-Z0-9]+$/i.test(id)) return;
    window.__GA_MEASUREMENT_ID = id;
    window.dataLayer = window.dataLayer || [];
    window.gtag = function(){window.dataLayer.push(arguments);};
    window.gtag("js", new Date());
    window.gtag("config", id, {
      send_page_view: true,
      debug_mode: location.hostname === "localhost" || location.hostname === "127.0.0.1"
    });
    var s = document.createElement("script");
    s.async = true;
    s.src = "https://www.googletagmanager.com/gtag/js?id=" + id;
    document.head.appendChild(s);
  }).catch(function(){});
})();`,
        }}
      />
      <GaPageviews />
    </>
  );
}
