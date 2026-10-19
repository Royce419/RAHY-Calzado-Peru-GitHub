"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import "./welcome-intro.css";
import { getWelcomeTheme } from "../../lib/welcome-theme";

const SESSION_KEY = "rahy-welcome-seen-v1";

const subscribe = () => () => {};
function welcomeSnapshot(): "day" | "night" | "" {
  const params=new URLSearchParams(window.location.search);
  if (["producto","genero","categoria"].some(key=>params.has(key)))return "";
  try {if(sessionStorage.getItem(SESSION_KEY))return "";} catch { /* Optional persistence. */ }
  return getWelcomeTheme();
}

export default function WelcomeIntro() {
  const [dismissed, setDismissed] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const theme = useSyncExternalStore(subscribe,welcomeSnapshot,()=>"" as const);
  const visible = !dismissed && theme !== "";
  const skipButton = useRef<HTMLButtonElement>(null);
  const intro = useRef<HTMLDivElement>(null);

  const finish = () => {
    setLeaving(true);
  };

  useEffect(() => {
    if (!leaving) return;
    const timer = window.setTimeout(() => {
      try { sessionStorage.setItem(SESSION_KEY, "1"); } catch { /* Optional persistence. */ }
      setDismissed(true);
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
            <linearGradient id="rahy-person-shirt" x1="-8" y1="27" x2="11" y2="57" gradientUnits="userSpaceOnUse"><stop stopColor="#85bdc0" /><stop offset="1" stopColor="#3e7c89" /></linearGradient>
            <linearGradient id="rahy-person-denim" x1="-4" y1="0" x2="5" y2="40" gradientUnits="userSpaceOnUse"><stop stopColor="#3a6378" /><stop offset="1" stopColor="#193748" /></linearGradient>
            <linearGradient id="rahy-person-skin" x1="-4" y1="4" x2="9" y2="20" gradientUnits="userSpaceOnUse"><stop stopColor="#e4b38e" /><stop offset="1" stopColor="#bd815d" /></linearGradient>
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
            <g transform="translate(43 108)">
              <g className="rahyWelcomePerson">
                <g className="rahyWelcomeBounce">
                  <ellipse cx="1" cy="105" rx="16" ry="2.5" fill="#061c26" opacity=".22" />
                  <g transform="translate(0 57)"><g className="rahyWelcomeLegBack">
                    <path d="M-4 0h8l3 20-4 20h-5l2-20-4-20Z" fill="#203f50" />
                    <path d="M-2 38h6l2 2 7 2c3 1 3 4 0 4H-3l1-8Z" fill="#283a3f" />
                    <path d="M-3 45h16" stroke="#b9c4bc" strokeWidth="1.5" strokeLinecap="round" />
                  </g></g>
                  <g transform="translate(-3 31)"><g className="rahyWelcomeArmBack">
                    <path d="M-2 0h4l-4 15 5 10-3 2-7-11 5-16Z" fill="#bb835f" />
                    <path d="M-4-3h7v9l-8-1 1-8Z" fill="#3d7d88" />
                  </g></g>
                  <path d="M-9 29c-10-3-14 3-13 12l2 14 11 2V29Z" fill="var(--welcome-backpack)" />
                  <path d="M-20 37h7v12h-6l-1-12Z" fill="#a87941" opacity=".5" />
                  <path d="M-16 31c-3-9 8-11 8-2" stroke="#916835" strokeWidth="1.5" />
                  <path d="M-6 27c3-3 10-3 14 0l3 13-2 17H-8l1-15 1-15Z" fill="url(#rahy-person-shirt)" />
                  <path d="M-7 56h16v3H-7z" fill="#173948" />
                  <path d="M-3 22v5c2 3 7 3 8 0l-1-7-7 2Z" fill="#c78d68" />
                  <path d="M-4 25c1 5 9 5 10 0" stroke="#c1dadd" strokeWidth="1.2" />
                  <path d="M-6 31c4 8 5 16 3 25" stroke="#234f5d" strokeWidth="2" opacity=".55" />
                  <path d="M4 39 6 50m-7-5 7 3" stroke="#b6d3d5" strokeWidth=".8" opacity=".45" />
                  <path d="M-6 10c0-6 5-10 11-8 5 1 6 5 5 10l3 3-3 1-1 5c-2 3-7 4-10 1l-4-6-1-6Z" fill="url(#rahy-person-skin)" />
                  <path d="M-6 14c-5-6-2-15 5-15 6-2 12 2 12 7L6 5 1 3l-5 5v7l-2-1Z" fill="#263032" />
                  <path d="M-5 3c3-4 10-3 13 0" stroke="#55574c" strokeWidth="1.1" opacity=".7" />
                  <ellipse cx="-3" cy="13" rx="2" ry="2.6" fill="#d09b76" />
                  <path d="M-3 12v2m9-4 3 1" stroke="#795441" strokeWidth=".8" strokeLinecap="round" />
                  <circle cx="8" cy="12" r=".7" fill="#293132" />
                  <path d="m8 19 2-.4" stroke="#845a46" strokeWidth=".7" strokeLinecap="round" />
                  <path d="M1 21c2 2 5 2 7 0" stroke="#765d4a" strokeWidth="1" opacity=".35" />
                  <g transform="translate(6 31)"><g className="rahyWelcomeArmFront">
                    <path d="M-2 3 4 16l8 6 3-1 2 2-1 3-4 1-12-9-6-13 4-2Z" fill="#d39b75" />
                    <path d="M-4-5c5-1 8 3 9 11L-2 9-6 0l2-5Z" fill="#72acb3" />
                    <path d="m3 17 9 6" stroke="#b47e59" strokeWidth=".8" />
                  </g></g>
                  <g transform="translate(0 57)"><g className="rahyWelcomeLegFront">
                    <path d="M-4 0h9l-5 22 3 19h-6l-5-20 4-21Z" fill="url(#rahy-person-denim)" />
                    <path d="M0 3-4 21 0 36" stroke="#6d8893" strokeWidth=".8" opacity=".6" />
                    <path d="M-3 39h7l2 2 7 2c3 1 3 4 0 4H-4l1-8Z" fill="#d6b677" />
                    <path d="M-1 41 5 42m-4 1 5 1" stroke="#fff0cb" strokeWidth="1" strokeLinecap="round" />
                    <path d="M-4 47h17" stroke="#e2e0cf" strokeWidth="1.8" strokeLinecap="round" />
                    <path d="M-2 40v4" stroke="#8d744c" strokeWidth="1.5" />
                  </g></g>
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
