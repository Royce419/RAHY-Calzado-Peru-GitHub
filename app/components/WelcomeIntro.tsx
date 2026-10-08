"use client";

import { useEffect, useRef, useState } from "react";
import "./welcome-intro.css";
import { getWelcomeTheme } from "../../lib/welcome-theme";

const SESSION_KEY = "rahy-welcome-seen-v1";

export default function WelcomeIntro() {
  const [visible, setVisible] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [theme, setTheme] = useState<"day" | "night">("night");
  const skipButton = useRef<HTMLButtonElement>(null);
  const intro = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (["producto", "genero", "categoria"].some(key => params.has(key))) return;
    try { if (sessionStorage.getItem(SESSION_KEY)) return; } catch { /* Storage may be unavailable in private browsers. */ }
    setTheme(getWelcomeTheme());
    setVisible(true);
  }, []);

  const finish = () => {
    setLeaving(true);
  };

  useEffect(() => {
    if (!leaving) return;
    const timer = window.setTimeout(() => {
      try { sessionStorage.setItem(SESSION_KEY, "1"); } catch { /* Optional persistence. */ }
      setVisible(false);
    }, window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 750);
    return () => window.clearTimeout(timer);
  }, [leaving]);

  useEffect(() => {
    if (!visible) return;
    const storefront = document.getElementById("inicio");
    const previousFocus = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    const previousInert = storefront?.inert ?? false;
    document.body.style.overflow = "hidden";
    if (storefront) storefront.inert = true;
    const focusTarget = skipButton.current?.getClientRects().length ? skipButton.current : intro.current;
    focusTarget?.focus({ preventScroll: true });
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const timer = window.setTimeout(() => {
      setLeaving(true);
    }, reducedMotion ? 1400 : 5000);
    return () => {
      window.clearTimeout(timer);
      document.body.style.overflow = previousOverflow;
      if (storefront) storefront.inert = previousInert;
      if (previousFocus instanceof HTMLElement && previousFocus !== document.body && previousFocus.isConnected) previousFocus.focus({ preventScroll: true });
    };
  }, [visible]);

  if (!visible) return null;
  return (
    <div ref={intro} tabIndex={-1} className={`rahyWelcome ${theme === "day" ? "rahyWelcomeDay" : "rahyWelcomeNight"}${leaving ? " rahyWelcomeLeaving" : ""}`} role="dialog" aria-modal="true" aria-labelledby="rahy-welcome-title" onKeyDown={event => { if (event.key === "Escape") finish(); if (event.key === "Tab") { event.preventDefault(); const target = skipButton.current?.getClientRects().length ? skipButton.current : intro.current; target?.focus(); } }}>
      <button ref={skipButton} type="button" className="rahyWelcomeSkip" onClick={finish}>Omitir <span aria-hidden="true">→</span></button>
      <div className="rahyWelcomeContent">
        <svg className="rahyWelcomeScene" viewBox="0 0 360 250" fill="none" aria-hidden="true">
          <defs>
            <radialGradient id="rahy-scene-halo"><stop stopColor="var(--welcome-halo)" stopOpacity=".6" /><stop offset="1" stopColor="#17343d" stopOpacity="0" /></radialGradient>
            <linearGradient id="rahy-store-wall" x1="175" y1="104" x2="321" y2="212" gradientUnits="userSpaceOnUse"><stop stopColor="var(--welcome-wall-start)" /><stop offset="1" stopColor="var(--welcome-wall-end)" /></linearGradient>
            <linearGradient id="rahy-store-sign" x1="183" y1="79" x2="313" y2="112" gradientUnits="userSpaceOnUse"><stop stopColor="#2e6671" /><stop offset="1" stopColor="#102b35" /></linearGradient>
            <linearGradient id="rahy-window-glow" x1="188" y1="150" x2="249" y2="197" gradientUnits="userSpaceOnUse"><stop stopColor="var(--welcome-window-start)" /><stop offset="1" stopColor="var(--welcome-window-end)" /></linearGradient>
            <radialGradient id="rahy-lamp-glow"><stop stopColor="#f7d783" stopOpacity=".5" /><stop offset="1" stopColor="#f7d783" stopOpacity="0" /></radialGradient>
          </defs>
          <circle cx="185" cy="126" r="111" fill="url(#rahy-scene-halo)" />
          <circle cx="286" cy="40" r="35" fill="url(#rahy-lamp-glow)" />
          <circle className="rahyWelcomeSun" cx="286" cy="40" r="12" fill="#f8deb0" />
          <circle className="rahyWelcomeMoonMask" cx="291" cy="35" r="11" fill="#15323c" />
          <g className="rahyWelcomeSunRays" stroke="#e5b75c" strokeWidth="2" strokeLinecap="round"><path d="M286 19v-4m0 50v-4m21-21h4m-50 0h4m36-15 3-3m-36 36 3-3m30 0 3 3m-36-36 3 3" /></g>
          <g className="rahyWelcomeStars" fill="#d4e8e4"><circle cx="94" cy="39" r="1.5" /><circle cx="143" cy="25" r="1" /><circle cx="232" cy="30" r="1.3" /><circle cx="321" cy="62" r="1" /><path d="M68 70v7m-3.5-3.5h7" stroke="#d4e8e4" strokeWidth="1" /></g>
          <g className="rahyWelcomeSkyline" fill="#23454e"><path d="M20 197V121h26v76H20Zm29 0v-53h29v53H49Zm34 0V111h24v86H83Zm27 0v-39h25v39h-25Z" /><path d="m13 121 20-16 20 16H13Zm61-10 21-16 21 16H74Z" fill="#2b515a" /><path d="M29 137h6v9h-6Zm0 20h6v9h-6Zm28 1h7v9h-7Zm34-30h6v9h-6Zm0 20h6v9h-6Z" fill="#b8985f" opacity=".35" /></g>
          <g className="rahyWelcomeCloud"><path d="M43 73c-2-11 12-15 18-8 5-15 26-12 27 1 14-2 18 16 4 16H49c-9 0-13-7-6-9Z" fill="#96b7be" opacity=".12" /></g>
          <ellipse cx="238" cy="216" rx="99" ry="12" fill="#061c26" opacity=".55" />
          <path d="M19 212h319l16 20H8l11-20Z" fill="var(--welcome-pavement)" />
          <path d="M18 221h324M55 213l-5 18m65-18-2 18m60-18v18m60-18 3 18m57-18 5 18" stroke="var(--welcome-paving-lines)" strokeWidth="1" />
          <ellipse className="rahyWelcomePavementGlow" cx="282" cy="217" rx="42" ry="9" fill="#f7d783" opacity=".13" />
          <g className="rahyWelcomeStreetLamp"><path d="M139 210V103c0-9 15-9 15 0" stroke="#709096" strokeWidth="3" strokeLinecap="round" /><path d="M146 103h17l-3 7h-11l-3-7Z" fill="#f5d197" /><circle cx="155" cy="112" r="31" fill="url(#rahy-lamp-glow)" /><path d="M135 211h9" stroke="#709096" strokeWidth="4" strokeLinecap="round" /></g>
          <path d="m321 104 16 9v99h-16V104Z" fill="#102c36" />
          <path d="M24 212h312" stroke="#62828a" strokeWidth="3" strokeLinecap="round" />
          <path d="M34 225h70m25 0h42m33 0h108" stroke="#36565e" strokeWidth="2" strokeLinecap="round" />
          <rect x="175" y="104" width="146" height="108" rx="6" fill="url(#rahy-store-wall)" />
          <path d="M175 205h146v7H175z" fill="#0e2a34" />
          <rect className="rahyWelcomeSign" x="183" y="79" width="130" height="33" rx="9" fill="url(#rahy-store-sign)" />
          <path d="M190 83h116" stroke="#89b5b9" strokeOpacity=".3" strokeLinecap="round" />
          <text x="248" y="101" fill="white" fontFamily="Arial, sans-serif" fontWeight="900" fontSize="21" textAnchor="middle" letterSpacing="2">RAHY</text>
          <path d="M172 111h152l-7 22H179l-7-22Z" fill="#dbb773" />
          <path d="m195 111-3 22m25-22-1 22m25-22v22m25-22 2 22m23-22 4 22" stroke="#f4dfae" strokeWidth="12" />
          <path d="M179 133c0 9 12 9 12 0 0 9 13 9 13 0 0 9 13 9 13 0 0 9 13 9 13 0 0 9 13 9 13 0 0 9 13 9 13 0 0 9 13 9 13 0 0 9 13 9 13 0 0 9 13 9 13 0 0 9 13 9 13 0" fill="#f4cc60" />
          <rect x="186" y="148" width="65" height="51" rx="5" fill="#0c2933" />
          <rect x="188" y="150" width="61" height="47" rx="4" fill="url(#rahy-window-glow)" />
          <path d="M194 169h49m-49 24h49" stroke="#80592e" strokeWidth="2" />
          <path d="M200 158c3 1 5-4 7-3l4 4 8 2c3 1 2 4-1 4h-18c-3 0-2-5 0-7Z" fill="#fff3d6" />
          <path d="M225 157c2 0 2-3 4-2l3 4 6 2c3 1 2 4 0 4h-14c-2 0-1-5 1-8Z" fill="#234b54" />
          <path d="m192 186 48-30" stroke="white" strokeWidth="5" opacity=".65" />
          <path d="M199 180c6 1 9-8 13-6l8 7 13 3c5 2 4 7-1 7h-30c-5 0-6-7-3-11Z" fill="#16778b" />
          <path d="M204 191h28" stroke="#173e49" strokeWidth="3" strokeLinecap="round" />
          <rect x="266" y="146" width="40" height="66" rx="4" fill="#173e49" />
          <rect className="rahyWelcomeDoorLight" x="269" y="149" width="34" height="63" rx="2" fill="#f8d983" />
          <g className="rahyWelcomeDoor"><rect x="269" y="149" width="34" height="63" rx="2" fill="#3e727b" /><path d="m275 154 22 25" stroke="#91b4ba" strokeWidth="3" /><circle cx="296" cy="186" r="2" fill="#f4cc60" /></g>
          <text x="219" y="144" fill="#d6c498" fontFamily="Arial, sans-serif" fontSize="4.5" letterSpacing="1.2" textAnchor="middle">CALZADO · PERÚ</text>
          <path d="M329 211v-29m0 14c-13 0-16-12-10-16 8-4 10 8 10 16Zm0-8c0-14 12-18 16-12 4 7-8 12-16 12Z" stroke="#548a73" strokeWidth="3" fill="#80ad8d" />
          <path d="M318 198h22l-4 14h-14l-4-14Z" fill="#d8a578" />
          <g className="rahyWelcomeWalker">
            <g transform="translate(43 112)">
              <g className="rahyWelcomePerson">
              <g className="rahyWelcomeBounce">
              <ellipse cx="0" cy="101" rx="19" ry="4" fill="#173e49" opacity=".12" />
              <g transform="translate(0 57)"><g className="rahyWelcomeLegBack"><path d="M0 0 5 22 0 39" stroke="#183c51" strokeWidth="9" strokeLinecap="round" /><path d="M-3 40h14" stroke="#173e49" strokeWidth="7" strokeLinecap="round" /></g></g>
              <g transform="translate(-1 30)"><g className="rahyWelcomeArmBack"><path d="M0 0-6 17 0 26" stroke="#cc946f" strokeWidth="7" strokeLinecap="round" /></g></g>
              <path d="M-9 31c-15-4-17 6-13 24l12 3 1-27Z" fill="var(--welcome-backpack)" />
              <path d="M-17 34v17" stroke="#b08848" strokeWidth="2" strokeLinecap="round" />
              <path d="M-6 24h14l4 33H-8l2-33Z" fill="#66a9b1" />
              <path d="M0 17v9" stroke="#dda784" strokeWidth="8" strokeLinecap="round" />
              <circle cx="2" cy="10" r="11" fill="#e5b28e" />
              <path d="M-9 9c-2-15 23-16 23-1L2 4-4 11l-5-2Z" fill="#173e49" />
              <circle cx="9" cy="11" r="1.3" fill="#173e49" />
              <g transform="translate(4 31)"><g className="rahyWelcomeArmFront"><path d="M0 0 8 15 18 17" stroke="#e5b28e" strokeWidth="7" strokeLinecap="round" /><path d="M0 0 4 7" stroke="#66a9b1" strokeWidth="10" strokeLinecap="round" /></g></g>
              <g transform="translate(0 57)"><g className="rahyWelcomeLegFront"><path d="M0 0-5 22 0 39" stroke="#244b63" strokeWidth="9" strokeLinecap="round" /><path d="M-3 40h14" stroke="#f4cc60" strokeWidth="7" strokeLinecap="round" /></g></g>
              </g>
              </g>
            </g>
          </g>
          <g className="rahyWelcomeSparkles" stroke="#d8ad43" strokeWidth="2" strokeLinecap="round"><path d="M158 85v12m-6-6h12M331 103v10m-5-5h10M257 51v8m-4-4h8" /><circle cx="148" cy="112" r="2" fill="#f4cc60" stroke="none" /><circle cx="324" cy="68" r="3" fill="#16778b" stroke="none" /></g>
        </svg>
        <div className="rahyWelcomeMessage"><div className="rahyWelcomeBrandMark" aria-hidden="true"><svg viewBox="0 0 48 30" fill="none"><path d="m3 27 15-23 9 14 5-8 13 17H34l-2-4-5 7-9-15-8 12H3Z" fill="currentColor" /></svg></div><span className="rahyWelcomeEyebrow">BIENVENIDO</span><h1 id="rahy-welcome-title"><span>RAHY <em>Perú</em></span></h1><p>Calzado para cada paso de tu camino.</p></div>
        <span className="rahyWelcomeProgress" aria-hidden="true"><span /></span>
      </div>
    </div>
  );
}
