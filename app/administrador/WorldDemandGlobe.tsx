"use client";

import {useEffect,useRef,useState} from "react";
import {AttributionControl,FullscreenControl,Map as MapLibreMap,Marker,NavigationControl,Popup,setWorkerUrl} from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import type {RankedDestination} from "../../lib/commercial-insights";

setWorkerUrl(new URL("maplibre-gl/dist/maplibre-gl-worker.mjs",import.meta.url).toString());

const worldStyle={
  version:8 as const,
  sources:{
    openStreetMap:{
      type:"raster" as const,
      tiles:["https://tile.openstreetmap.org/{z}/{x}/{y}.png"],
      tileSize:256,
      maxzoom:19,
      attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    },
  },
  layers:[
    {id:"space",type:"background" as const,paint:{"background-color":"#071a32"}},
    {id:"world",type:"raster" as const,source:"openStreetMap",paint:{"raster-saturation":-0.08,"raster-contrast":0.08}},
  ],
};

function markerContent(destination:RankedDestination){
  const content=document.createElement("div");
  content.className="ownerGlobePopup";
  const eyebrow=document.createElement("span");eyebrow.textContent=destination.country;
  const title=document.createElement("strong");title.textContent=destination.label;
  const detail=document.createElement("small");detail.textContent=destination.detail||"Destino verificado";
  const metrics=document.createElement("b");metrics.textContent=`${destination.orders} ${destination.orders===1?"pedido":"pedidos"} · ${destination.pairs} ${destination.pairs===1?"par":"pares"} · ${destination.percentage}%`;
  content.append(eyebrow,title,detail,metrics);
  return content;
}

export default function WorldDemandGlobe({destinations}:{destinations:RankedDestination[]}){
  const [ready,setReady]=useState(false),[error,setError]=useState(false),[spinning,setSpinning]=useState(()=>typeof window==="undefined"||!window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const container=useRef<HTMLDivElement>(null),mapRef=useRef<MapLibreMap|null>(null),spinRef=useRef(spinning);

  useEffect(()=>{spinRef.current=spinning;},[spinning]);

  useEffect(()=>{
    if(!container.current)return;
    let disposed=false,spinTimer:number|undefined;
    const failureTimer=window.setTimeout(()=>{if(!disposed)setError(true);},10000);
    const map=new MapLibreMap({
      container:container.current,
      style:worldStyle,
      center:[-74,-8],
      zoom:1.05,
      minZoom:.65,
      maxZoom:18,
      maxPitch:70,
      attributionControl:false,
      canvasContextAttributes:{antialias:true},
      locale:{
        "NavigationControl.ZoomIn":"Acercar",
        "NavigationControl.ZoomOut":"Alejar",
        "NavigationControl.ResetBearing":"Arrastra para girar; pulsa para orientar al norte",
        "FullscreenControl.Enter":"Ver en pantalla completa",
        "FullscreenControl.Exit":"Salir de pantalla completa",
      },
    });
    mapRef.current=map;
    map.addControl(new NavigationControl({showCompass:true,showZoom:true,visualizePitch:true}),"top-right");
    map.addControl(new FullscreenControl({pseudo:true}),"top-right");
    map.addControl(new AttributionControl({compact:true}),"bottom-right");

    const scheduleSpin=(delay=900)=>{
      window.clearTimeout(spinTimer);
      spinTimer=window.setTimeout(()=>{
        if(disposed)return;
        if(spinRef.current&&!map.isMoving()&&map.getZoom()<3.2){
          const center=map.getCenter();
          map.easeTo({center:[center.lng-3.2,center.lat],duration:1000,easing:value=>value});
        }
        scheduleSpin();
      },delay);
    };
    const pauseForExploration=()=>{
      spinRef.current=false;setSpinning(false);
    };

    map.on("style.load",()=>{
      map.setProjection({type:"globe"});
      map.setSky({"sky-color":"#06162e","horizon-color":"#b9e2ff","fog-color":"#d9efff","fog-ground-blend":.45,"horizon-fog-blend":.18,"sky-horizon-blend":.5,"atmosphere-blend":1});
      for(const destination of destinations){
        if(destination.latitude===null||destination.longitude===null)continue;
        const size=Math.max(22,Math.min(46,22+Math.sqrt(destination.percentage)*2.2));
        const element=document.createElement("button");
        element.type="button";element.className="ownerGlobeMarker";element.style.setProperty("--marker-size",`${size}px`);
        element.setAttribute("aria-label",`${destination.label}, ${destination.country}: ${destination.orders} pedidos, ${destination.percentage}% del periodo`);
        element.append(document.createElement("i"),document.createElement("span"));
        const popup=new Popup({offset:Math.round(size/2)+8,closeButton:true,closeOnClick:false,maxWidth:"260px"}).setDOMContent(markerContent(destination));
        new Marker({element,anchor:"center"}).setLngLat([destination.longitude,destination.latitude]).setPopup(popup).addTo(map);
      }
      window.clearTimeout(failureTimer);
      setReady(true);setError(false);scheduleSpin(1200);
    });
    map.on("mousedown",pauseForExploration);
    map.on("touchstart",pauseForExploration);
    map.on("wheel",pauseForExploration);
    return()=>{
      disposed=true;window.clearTimeout(failureTimer);window.clearTimeout(spinTimer);
      map.remove();mapRef.current=null;
    };
  },[destinations]);

  const showWholeWorld=()=>mapRef.current?.easeTo({center:[-28,12],zoom:1.05,pitch:0,bearing:0,duration:1200});
  const toggleSpin=()=>{
    const next=!spinRef.current;spinRef.current=next;setSpinning(next);
    if(next&&mapRef.current){const center=mapRef.current.getCenter();mapRef.current.easeTo({center:[center.lng-1,center.lat],duration:500});}
  };

  return <div className="ownerMapFrame ownerWorldGlobe">
    <div ref={container} className="ownerMapCanvas" role="application" aria-label="Globo mundial 3D de pedidos. Arrastra para rotar y usa la rueda o los controles para acercar y alejar."/>
    <div className="ownerGlobeGuide" aria-hidden="true"><span>GLOBO 3D</span><b>Arrastra para girar</b><small>Acerca para explorar ciudades</small></div>
    <div className="ownerGlobeActions"><button type="button" onClick={showWholeWorld}>Ver todo el mundo</button><button type="button" aria-pressed={spinning} onClick={toggleSpin}>{spinning?"Pausar giro":"Activar giro"}</button></div>
    {!ready&&<span className="ownerMapStatus" role="status">{error?"No se pudo iniciar el globo 3D. Revisa la conexión e inténtalo otra vez.":"Preparando el globo 3D…"}</span>}
  </div>;
}
