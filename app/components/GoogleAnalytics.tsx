"use client";
import Script from "next/script";
import { useEffect, useRef, useState } from "react";
import { analyticsCommand, GA_MEASUREMENT_ID, trackEvent } from "../../lib/analytics";

export default function GoogleAnalytics() {
  const initialized = useRef(false);
  const [scriptReady, setScriptReady] = useState(false);
  useEffect(() => {
    if (!GA_MEASUREMENT_ID || initialized.current) return;
    initialized.current = true;
    analyticsCommand("js", new Date());
    analyticsCommand("config", GA_MEASUREMENT_ID, {
      send_page_view: false, allow_google_signals: false, allow_ad_personalization_signals: false,
      page_location: window.location.origin + window.location.pathname, page_referrer: "", page_title: "RAHY Perú | Calzado",
    });
    trackEvent("page_view");
  }, []);
  useEffect(() => {
    if (!GA_MEASUREMENT_ID) return;
    const click = (event: MouseEvent) => {
      const link = event.target instanceof Element ? event.target.closest("a") : null;
      if (!link) return;
      const url = new URL(link.href, window.location.origin);
      if (url.hostname === "wa.me" && url.pathname === "/51912512980") {
        trackEvent("contact_whatsapp", { contact_method: "whatsapp" });
      }
    };
    document.addEventListener("click", click);
    return () => document.removeEventListener("click", click);
  }, []);
  useEffect(() => {
    if (!GA_MEASUREMENT_ID) return;
    const load = () => setScriptReady(true);
    const timer = window.setTimeout(load, 12_000);
    window.addEventListener("pointerdown", load, { once: true, passive: true });
    window.addEventListener("keydown", load, { once: true });
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("pointerdown", load);
      window.removeEventListener("keydown", load);
    };
  }, []);
  if (!GA_MEASUREMENT_ID) return null;
  return scriptReady ? <Script id="rahy-google-analytics" src={`https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}`} strategy="afterInteractive" /> : null;
}
