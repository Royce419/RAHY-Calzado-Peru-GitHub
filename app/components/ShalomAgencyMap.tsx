"use client";
import { useEffect, useRef, useState } from "react";
import type { Map, LayerGroup } from "leaflet";
import "leaflet/dist/leaflet.css";
import { hasAgencyCoordinates, type ShalomAgency } from "../../lib/shalom-agencies";
import styles from "./ShalomAgencyInput.module.css";
export default function ShalomAgencyMap({ agencies, selected, onSelect, active }: { agencies: ShalomAgency[]; selected: ShalomAgency | null; onSelect: (agency: ShalomAgency) => void; active: boolean }) {
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<Map | null>(null);
  const markers = useRef<LayerGroup | null>(null);
  const leaflet = useRef<typeof import("leaflet") | null>(null);
  const fitView = useRef<(() => void) | null>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState(false);
  useEffect(() => {
    let cancelled = false;
    let resize: ResizeObserver | undefined;
    import("leaflet").then(L => {
      if (cancelled || !container.current) return;
      leaflet.current = L;
      map.current = L.map(container.current, { scrollWheelZoom: false }).setView([-12.06, -77.04], 11);
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' }).addTo(map.current);
      markers.current = L.layerGroup().addTo(map.current);
      resize = new ResizeObserver(() => {
        map.current?.invalidateSize();
        fitView.current?.();
      });
      resize.observe(container.current);
      setReady(true);
    }).catch(() => { if (!cancelled) setError(true); });
    return () => { cancelled = true; resize?.disconnect(); map.current?.remove(); map.current = null; };
  }, []);
  useEffect(() => {
    const L = leaflet.current;
    if (!ready || !L || !map.current || !markers.current) return;
    map.current.invalidateSize();
    markers.current.clearLayers();
    const located = agencies.filter(hasAgencyCoordinates);
    for (const agency of located) {
      const isSelected = agency.id === selected?.id;
      const marker = L.marker([agency.latitude, agency.longitude], { title: agency.name, icon: L.divIcon({ className: styles.marker, html: `<span class="${isSelected ? styles.activeMarker : styles.markerBadge}">S</span>`, iconSize: [34, 38], iconAnchor: [17, 38] }) });
      const tooltip = document.createElement("span");
      tooltip.textContent = agency.name;
      marker.bindTooltip(tooltip, { direction: "top", offset: [0, -32] }).on("click", () => onSelect(agency)).addTo(markers.current);
      if (isSelected) marker.openTooltip();
    }
    fitView.current = () => {
      const currentMap = map.current;
      if (!currentMap) return;
      const size = currentMap.getSize();
      if (size.x > 0 && size.y > 0) {
        if (selected && hasAgencyCoordinates(selected)) currentMap.setView([selected.latitude, selected.longitude], 15, { animate: false });
        else if (located.length) currentMap.fitBounds(L.latLngBounds(located.map(agency => [agency.latitude, agency.longitude])), { padding: [35, 35], maxZoom: 13, animate: false });
      }
    };
    fitView.current();
  }, [ready, agencies, selected, onSelect, active]);
  return <><div ref={container} className={styles.map}/>{!ready && <span className={styles.mapStatus} role="status">{error ? "El mapa no está disponible. Puedes elegir una agencia desde la lista." : "Cargando mapa…"}</span>}</>;
}
