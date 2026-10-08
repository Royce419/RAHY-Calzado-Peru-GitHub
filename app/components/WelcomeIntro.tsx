"use client";

import { useEffect, useRef, useState } from "react";
import "./welcome-intro.css";

const SESSION_KEY = "rahy-welcome-seen-v1";

export default function WelcomeIntro() {
  const [visible, setVisible] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const skipButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (["producto", "genero", "categoria"].some(key => params.has(key))) return;
    try { if (sessionStorage.getItem(SESSION_KEY)) return; } catch { /* Storage may be unavailable in private browsers. */ }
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
    }, window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 650);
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
    skipButton.current?.focus({ preventScroll: true });
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const timer = window.setTimeout(() => {
      setLeaving(true);
    }, reducedMotion ? 1400 : 4500);
    return () => {
      window.clearTimeout(timer);
      document.body.style.overflow = previousOverflow;
      if (storefront) storefront.inert = previousInert;
      if (previousFocus instanceof HTMLElement && previousFocus !== document.body && previousFocus.isConnected) previousFocus.focus({ preventScroll: true });
    };
  }, [visible]);

  if (!visible) return null;
  return (
    <div className={`rahyWelcome${leaving ? " rahyWelcomeLeaving" : ""}`} role="dialog" aria-modal="true" aria-labelledby="rahy-welcome-title" onKeyDown={event => { if (event.key === "Escape") finish(); if (event.key === "Tab") { event.preventDefault(); skipButton.current?.focus(); } }}>
      <button ref={skipButton} type="button" className="rahyWelcomeSkip" onClick={finish}>Omitir <span aria-hidden="true">→</span></button>
      <div className="rahyWelcomeContent">
        <svg className="rahyWelcomeScene" viewBox="0 0 360 250" fill="none" aria-hidden="true">
          <circle cx="185" cy="126" r="111" fill="#e4efec" />
          <circle cx="292" cy="48" r="17" fill="#f4cc60" />
          <path d="M24 212h312" stroke="#aec7c1" strokeWidth="3" strokeLinecap="round" />
          <path d="M34 225h70m25 0h42m33 0h108" stroke="#d3e0dc" strokeWidth="2" strokeLinecap="round" />
          <rect x="175" y="104" width="146" height="108" rx="6" fill="#fffaf0" />
          <rect x="183" y="79" width="130" height="33" rx="9" fill="#173e49" />
          <text x="248" y="101" fill="white" fontFamily="Arial, sans-serif" fontWeight="900" fontSize="21" textAnchor="middle" letterSpacing="2">RAHY</text>
          <path d="M172 111h152l-7 22H179l-7-22Z" fill="#f4cc60" />
          <path d="m195 111-3 22m25-22-1 22m25-22v22m25-22 2 22m23-22 4 22" stroke="#fff3c7" strokeWidth="12" />
          <path d="M179 133c0 9 12 9 12 0 0 9 13 9 13 0 0 9 13 9 13 0 0 9 13 9 13 0 0 9 13 9 13 0 0 9 13 9 13 0 0 9 13 9 13 0 0 9 13 9 13 0 0 9 13 9 13 0 0 9 13 9 13 0" fill="#f4cc60" />
          <rect x="188" y="150" width="61" height="47" rx="5" fill="#dcebea" stroke="#bdd5d1" strokeWidth="2" />
          <path d="m192 186 48-30" stroke="white" strokeWidth="5" opacity=".65" />
          <path d="M199 180c6 1 9-8 13-6l8 7 13 3c5 2 4 7-1 7h-30c-5 0-6-7-3-11Z" fill="#16778b" />
          <path d="M204 191h28" stroke="#173e49" strokeWidth="3" strokeLinecap="round" />
          <rect x="266" y="146" width="40" height="66" rx="4" fill="#173e49" />
          <g className="rahyWelcomeDoor"><rect x="269" y="149" width="34" height="63" rx="2" fill="#96bdb7" /><path d="m275 154 22 25" stroke="#dcebea" strokeWidth="3" /><circle cx="296" cy="186" r="2" fill="#f4cc60" /></g>
          <path d="M329 211v-29m0 14c-13 0-16-12-10-16 8-4 10 8 10 16Zm0-8c0-14 12-18 16-12 4 7-8 12-16 12Z" stroke="#548a73" strokeWidth="3" fill="#80ad8d" />
          <path d="M318 198h22l-4 14h-14l-4-14Z" fill="#d8a578" />
          <g className="rahyWelcomeWalker">
            <g transform="translate(43 112)">
              <g className="rahyWelcomePerson">
              <ellipse cx="0" cy="101" rx="19" ry="4" fill="#173e49" opacity=".12" />
              <g transform="translate(0 57)"><g className="rahyWelcomeLegBack"><path d="M0 0 5 22 0 39" stroke="#214e58" strokeWidth="9" strokeLinecap="round" /><path d="M-3 40h14" stroke="#173e49" strokeWidth="7" strokeLinecap="round" /></g></g>
              <g transform="translate(-1 30)"><g className="rahyWelcomeArmBack"><path d="M0 0-6 17 0 26" stroke="#cc946f" strokeWidth="7" strokeLinecap="round" /></g></g>
              <path d="M-6 24h14l4 33H-8l2-33Z" fill="#16778b" />
              <path d="M0 17v9" stroke="#dda784" strokeWidth="8" strokeLinecap="round" />
              <circle cx="2" cy="10" r="11" fill="#e5b28e" />
              <path d="M-9 9c-2-15 23-16 23-1L2 4-4 11l-5-2Z" fill="#173e49" />
              <circle cx="9" cy="11" r="1.3" fill="#173e49" />
              <g transform="translate(4 31)"><g className="rahyWelcomeArmFront"><path d="M0 0 8 15 18 17" stroke="#e5b28e" strokeWidth="7" strokeLinecap="round" /><path d="M0 0 4 7" stroke="#16778b" strokeWidth="10" strokeLinecap="round" /></g></g>
              <g transform="translate(0 57)"><g className="rahyWelcomeLegFront"><path d="M0 0-5 22 0 39" stroke="#173e49" strokeWidth="9" strokeLinecap="round" /><path d="M-3 40h14" stroke="#f4cc60" strokeWidth="7" strokeLinecap="round" /></g></g>
              </g>
            </g>
          </g>
        </svg>
        <div className="rahyWelcomeMessage"><span className="rahyWelcomeEyebrow">BIENVENIDO</span><h1 id="rahy-welcome-title"><span>RAHY Perú</span></h1><p>Calzado para cada paso de tu camino.</p></div>
        <span className="rahyWelcomeProgress" aria-hidden="true"><span /></span>
      </div>
    </div>
  );
}
