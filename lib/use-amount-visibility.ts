"use client";
import { useEffect, useState } from "react";

const key = "rahy-owner-hide-amounts";
export function useAmountVisibility() {
  const [hidden, setHidden] = useState<boolean | null>(null);
  useEffect(() => {
    const read = () => {
      try { setHidden(localStorage.getItem(key) === "true"); }
      catch { setHidden(false); }
    };
    read();
    const onStorage = (event: StorageEvent) => { if (event.key === key || event.key === null) read(); };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);
  const toggle = () => {
    const next = hidden === false;
    setHidden(next);
    try { localStorage.setItem(key, String(next)); } catch { /* Works even if storage is blocked. */ }
  };
  return { hidden, toggle };
}
