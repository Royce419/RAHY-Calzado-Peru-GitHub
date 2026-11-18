"use client";

import {useSyncExternalStore} from "react";

const subscribe = (onChange: () => void) => {
  window.addEventListener("hashchange", onChange);
  window.addEventListener("popstate", onChange);
  return () => {window.removeEventListener("hashchange", onChange); window.removeEventListener("popstate", onChange);};
};
const snapshot = () => window.location.hash.slice(1) || "resumen";
const serverSnapshot = () => "resumen";

export function useAdminSection() {
  const hash = useSyncExternalStore(subscribe, snapshot, serverSnapshot);
  const section = ["renovaciones", "consumo-neon", "almacenamiento", "conectados"].includes(hash) ? "recursos" : hash;
  return ["resumen", "atencion", "notificaciones", "clientes", "ranking", "recursos", "historial-catalogo"].includes(section) ? section : "resumen";
}
