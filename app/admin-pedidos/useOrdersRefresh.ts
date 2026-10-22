/**
 * FUNCIÓN PRINCIPAL: Actualización de la lista de pedidos, con control de pausa, carga y errores.
 * Mapa del proyecto: docs/GUIA_DEL_CODIGO.md
 */
"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { AdminOrder } from "./AdminOrders";

export function useOrdersRefresh(onOrders: (orders: AdminOrder[]) => void, paused: boolean) {
  const [refreshing, setRefreshing] = useState(false);
  const [refreshError, setRefreshError] = useState("");
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const active = useRef<AbortController | null>(null);
  const lastActivity = useRef(0);
  const started = useRef(false);
  const lastRequest = useRef(0);

  const refresh = useCallback(async () => {
    if (paused || active.current || document.visibilityState === "hidden") return;
    lastActivity.current = Date.now();
    lastRequest.current = Date.now();
    const controller = new AbortController();
    active.current = controller;
    setRefreshing(true);
    setRefreshError("");
    let timedOut = false;
    const timeout = window.setTimeout(() => { timedOut = true; controller.abort(); }, 20_000);
    try {
      const response = await fetch("/api/admin/orders/list", { cache: "no-store", signal: controller.signal });
      const data = await response.json();
      if (!response.ok || !Array.isArray(data.orders)) throw new Error(data.error || "No se pudieron actualizar los pedidos.");
      if (controller.signal.aborted) return;
      onOrders(data.orders);
      setLastUpdated(new Date());
    } catch (cause) {
      if (!controller.signal.aborted || timedOut) setRefreshError(timedOut ? "La conexión está tardando. Tus pedidos siguen visibles; vuelve a intentar." : cause instanceof Error ? cause.message : "No se pudo conectar. Vuelve a intentar.");
    } finally {
      window.clearTimeout(timeout);
      if (active.current === controller) {
        active.current = null;
        setRefreshing(false);
      }
    }
  }, [paused, onOrders]);

  useEffect(() => {
    if (paused) return;
    if (!started.current) {
      started.current = true;
      lastActivity.current = Date.now();
      lastRequest.current = Date.now();
    }
    // Both panels already received the current list from the server.
    const refreshAutomatically = () => {
      if (Date.now() - lastActivity.current >= 120_000 || Date.now() - lastRequest.current < 120_000) return;
      const activity = lastActivity.current;
      void refresh();
      lastActivity.current = activity;
    };
    const interval = window.setInterval(refreshAutomatically, 120_000);
    const onActivity = () => {
      const wasIdle = Date.now() - lastActivity.current >= 120_000;
      lastActivity.current = Date.now();
      if (wasIdle) refreshAutomatically();
    };
    const onVisible = () => { if (document.visibilityState === "visible") { lastActivity.current = Date.now(); refreshAutomatically(); } };
    const activityEvents = ["pointerdown", "keydown", "scroll"];
    activityEvents.forEach(event => window.addEventListener(event, onActivity, { passive: true, capture: true }));
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("online", onVisible);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("online", onVisible);
      activityEvents.forEach(event => window.removeEventListener(event, onActivity, true));
      active.current?.abort();
    };
  }, [paused, refresh]);

  return { refresh, refreshing, refreshError, lastUpdated };
}
