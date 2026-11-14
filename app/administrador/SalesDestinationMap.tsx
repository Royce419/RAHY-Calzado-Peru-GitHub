"use client";

import {useEffect,useRef,useState} from "react";
import type {LayerGroup,Map} from "leaflet";
import "leaflet/dist/leaflet.css";
import type {RankedDestination} from "../../lib/commercial-insights";

export default function SalesDestinationMap({destinations,view}:{destinations:RankedDestination[];view:"peru"|"world"}){
  const container=useRef<HTMLDivElement>(null),map=useRef<Map|null>(null),layers=useRef<LayerGroup|null>(null),leaflet=useRef<typeof import("leaflet")|null>(null);
  const [ready,setReady]=useState(false),[error,setError]=useState(false);
  useEffect(()=>{
    let cancelled=false;let resize:ResizeObserver|undefined;
    import("leaflet").then(L=>{
      if(cancelled||!container.current)return;
      leaflet.current=L;map.current=L.map(container.current,{scrollWheelZoom:false,zoomControl:true}).setView([-9.19,-75.02],5);
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png",{maxZoom:18,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'}).addTo(map.current);
      layers.current=L.layerGroup().addTo(map.current);
      resize=new ResizeObserver(()=>map.current?.invalidateSize());resize.observe(container.current);setReady(true);
    }).catch(()=>{if(!cancelled)setError(true);});
    return()=>{cancelled=true;resize?.disconnect();map.current?.remove();map.current=null;};
  },[]);
  useEffect(()=>{
    const L=leaflet.current,currentMap=map.current,currentLayers=layers.current;if(!ready||!L||!currentMap||!currentLayers)return;
    currentLayers.clearLayers();currentMap.invalidateSize();
    const visible=destinations.filter(destination=>destination.latitude!==null&&destination.longitude!==null&&(view==="world"||destination.country==="Perú"));
    for(const destination of visible){
      const radius=Math.max(8,Math.min(25,8+Math.sqrt(destination.percentage)*3.1));
      const marker=L.circleMarker([destination.latitude!,destination.longitude!],{radius,color:"#fff",weight:2,fillColor:destination.country==="Perú"?"#0064cc":"#7a4ed1",fillOpacity:.82});
      const tooltip=document.createElement("span");tooltip.textContent=`${destination.label}: ${destination.orders} pedidos · ${destination.percentage}% del periodo`;
      marker.bindTooltip(tooltip,{direction:"top",offset:[0,-radius]}).addTo(currentLayers);
    }
    if(visible.length){currentMap.fitBounds(L.latLngBounds(visible.map(destination=>[destination.latitude!,destination.longitude!])),{padding:[34,34],maxZoom:view==="peru"?7:5,animate:false});}
    else currentMap.setView(view==="peru"?[-9.19,-75.02]:[8,-25],view==="peru"?5:2,{animate:false});
  },[destinations,ready,view]);
  return <div className="ownerMapFrame"><div ref={container} className="ownerMapCanvas" aria-label={view==="peru"?"Mapa de pedidos en Perú":"Mapa mundial de pedidos"}/>{!ready&&<span className="ownerMapStatus" role="status">{error?"No se pudo cargar el mapa. Los porcentajes siguen disponibles en la lista.":"Cargando mapa de pedidos…"}</span>}</div>;
}
