"use client";

import {useEffect,useMemo,useRef,useState} from "react";
import {AttributionControl,FullscreenControl,Map as MapLibreMap,Marker,NavigationControl,Popup,setWorkerUrl} from "maplibre-gl";
import type {GeoJSONSource} from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import type {DemandFilterKey,RankedDestination} from "../../lib/commercial-insights";
import {cityLightsData,nightMaskData} from "../../lib/globe-daylight";

setWorkerUrl(new URL("maplibre-gl/dist/maplibre-gl-worker.mjs",import.meta.url).toString());

const filters:Array<{key:DemandFilterKey;label:string;short:string}>=[
  {key:"all",label:"Todos los pedidos",short:"Todos"},
  {key:"due",label:"Pago pendiente",short:"Deben"},
  {key:"packing",label:"Pedidos empacados",short:"Empacados"},
  {key:"transit",label:"Pedidos en tránsito",short:"En ruta"},
  {key:"delivered",label:"Pedidos entregados",short:"Entregados"},
];

const worldStyle={
  version:8 as const,
  sources:{openStreetMap:{type:"raster" as const,tiles:["https://tile.openstreetmap.org/{z}/{x}/{y}.png"],tileSize:256,maxzoom:19,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'}},
  layers:[
    {id:"space",type:"background" as const,paint:{"background-color":"#010610"}},
    {id:"world",type:"raster" as const,source:"openStreetMap",paint:{"raster-opacity":.86,"raster-saturation":-.42,"raster-contrast":.24,"raster-hue-rotate":8,"raster-brightness-min":.06,"raster-brightness-max":.62}},
  ],
};

function demand(destination:RankedDestination,filter:DemandFilterKey){return destination.demand[filter];}
function filteredDestinations(destinations:RankedDestination[],filter:DemandFilterKey){return destinations.filter(destination=>destination.latitude!==null&&destination.longitude!==null&&demand(destination,filter).orders>0);}
function heatData(destinations:RankedDestination[],filter:DemandFilterKey){
  const visible=filteredDestinations(destinations,filter),maximum=Math.max(1,...visible.map(destination=>demand(destination,filter).orders));
  return {type:"FeatureCollection" as const,features:visible.map(destination=>({type:"Feature" as const,geometry:{type:"Point" as const,coordinates:[destination.longitude!,destination.latitude!]},properties:{intensity:demand(destination,filter).orders/maximum}}))};
}
function markerContent(destination:RankedDestination,filter:DemandFilterKey,percentage:number){
  const totals=demand(destination,filter),content=document.createElement("div");content.className="ownerGlobePopup";
  const eyebrow=document.createElement("span");eyebrow.textContent=`${destination.country} · ${filters.find(option=>option.key===filter)?.label||"Pedidos"}`;
  const title=document.createElement("strong");title.textContent=destination.label;
  const detail=document.createElement("small");detail.textContent=destination.detail||"Destino verificado";
  const metrics=document.createElement("b");metrics.textContent=`${totals.orders} ${totals.orders===1?"pedido":"pedidos"} · ${totals.pairs} ${totals.pairs===1?"par":"pares"} · ${percentage}% del filtro`;
  content.append(eyebrow,title,detail,metrics);return content;
}
function renderDemand(map:MapLibreMap,markers:Marker[],destinations:RankedDestination[],filter:DemandFilterKey){
  for(const marker of markers)marker.remove();
  const visible=filteredDestinations(destinations,filter),total=visible.reduce((sum,destination)=>sum+demand(destination,filter).orders,0);
  (map.getSource("demand-heat") as GeoJSONSource|undefined)?.setData(heatData(destinations,filter));
  return visible.map(destination=>{
    const totals=demand(destination,filter),percentage=Math.round(totals.orders/Math.max(1,total)*1000)/10;
    const size=Math.max(22,Math.min(46,22+Math.sqrt(percentage)*2.2));
    const element=document.createElement("button");element.type="button";element.className="ownerGlobeMarker";element.dataset.tone=filter;element.style.setProperty("--marker-size",`${size}px`);
    element.setAttribute("aria-label",`${destination.label}, ${destination.country}: ${totals.orders} pedidos, ${percentage}% del filtro`);
    element.append(document.createElement("i"),document.createElement("span"));
    const popup=new Popup({offset:Math.round(size/2)+8,closeButton:true,closeOnClick:false,maxWidth:"270px"}).setDOMContent(markerContent(destination,filter,percentage));
    return new Marker({element,anchor:"center"}).setLngLat([destination.longitude!,destination.latitude!]).setPopup(popup).addTo(map);
  });
}

export default function WorldDemandGlobe({destinations,focusCountry,onClearCountry}:{destinations:RankedDestination[];focusCountry?:string|null;onClearCountry?:()=>void}){
  const [ready,setReady]=useState(false),[error,setError]=useState(false),[spinning,setSpinning]=useState(()=>typeof window==="undefined"||!window.matchMedia("(prefers-reduced-motion: reduce)").matches),[filter,setFilter]=useState<DemandFilterKey>("all"),[solarTime,setSolarTime]=useState<Date|null>(null);
  const frame=useRef<HTMLDivElement>(null),container=useRef<HTMLDivElement>(null),mapRef=useRef<MapLibreMap|null>(null),markerRefs=useRef<Marker[]>([]),spinRef=useRef(spinning),filterRef=useRef(filter),destinationsRef=useRef(destinations),countryRef=useRef(focusCountry);
  const visibleCount=useMemo(()=>filteredDestinations(destinations,filter).reduce((sum,destination)=>sum+demand(destination,filter).orders,0),[destinations,filter]);
  const solarClock=solarTime?new Intl.DateTimeFormat("es-PE",{hour:"2-digit",minute:"2-digit",hour12:false,timeZone:"America/Lima"}).format(solarTime):"--:--";

  useEffect(()=>{spinRef.current=spinning;},[spinning]);
  useEffect(()=>{countryRef.current=focusCountry;},[focusCountry]);

  useEffect(()=>{
    if(!container.current||!frame.current)return;
    let disposed=false,spinTimer:number|undefined,solarTimer:number|undefined;
    const failureTimer=window.setTimeout(()=>{if(!disposed)setError(true);},10000);
    const map=new MapLibreMap({container:container.current,style:worldStyle,center:[-74,-8],zoom:1.05,minZoom:.65,maxZoom:18,maxPitch:70,attributionControl:false,canvasContextAttributes:{antialias:true},locale:{"NavigationControl.ZoomIn":"Acercar","NavigationControl.ZoomOut":"Alejar","NavigationControl.ResetBearing":"Arrastra para girar; pulsa para orientar al norte","FullscreenControl.Enter":"Ver en pantalla completa","FullscreenControl.Exit":"Salir de pantalla completa"}});
    mapRef.current=map;
    map.addControl(new NavigationControl({showCompass:true,showZoom:true,visualizePitch:true}),"top-right");
    map.addControl(new FullscreenControl({container:frame.current,pseudo:true}),"top-right");
    map.addControl(new AttributionControl({compact:true}),"bottom-right");
    const scheduleSpin=(delay=900)=>{window.clearTimeout(spinTimer);spinTimer=window.setTimeout(()=>{if(disposed)return;if(spinRef.current&&!countryRef.current&&!map.isMoving()&&map.getZoom()<3.2){const center=map.getCenter();map.easeTo({center:[center.lng-3.2,center.lat],duration:1000,easing:value=>value});}scheduleSpin();},delay);};
    const refreshSolar=()=>{const now=new Date();(map.getSource("night-shade") as GeoJSONSource|undefined)?.setData(nightMaskData(now));(map.getSource("city-lights") as GeoJSONSource|undefined)?.setData(cityLightsData(now));setSolarTime(now);};
    const pauseForExploration=()=>{spinRef.current=false;setSpinning(false);};
    map.on("style.load",()=>{
      map.setProjection({type:"globe"});
      map.setSky({"sky-color":"#020711","horizon-color":"#87bde4","fog-color":"#bcdcf0","fog-ground-blend":.42,"horizon-fog-blend":.14,"sky-horizon-blend":.45,"atmosphere-blend":1});
      const now=new Date();
      map.addSource("night-shade",{type:"geojson",data:nightMaskData(now)});
      map.addLayer({id:"night-shade",type:"fill",source:"night-shade",maxzoom:6,paint:{"fill-color":"#010511","fill-opacity":["*",["get","darkness"],.58],"fill-antialias":false}});
      map.addSource("city-lights",{type:"geojson",data:cityLightsData(now)});
      map.addLayer({id:"city-lights-halo",type:"circle",source:"city-lights",maxzoom:7,paint:{"circle-color":"#ff9d1f","circle-radius":["interpolate",["linear"],["zoom"],0,["interpolate",["linear"],["get","intensity"],.2,3,1,10],5,["interpolate",["linear"],["get","intensity"],.2,6,1,18]],"circle-blur":1,"circle-opacity":["interpolate",["linear"],["get","intensity"],.2,.34,1,.68]}});
      map.addLayer({id:"city-lights-glow",type:"circle",source:"city-lights",maxzoom:7,paint:{"circle-color":["interpolate",["linear"],["get","intensity"],.2,"#ff9f24",.65,"#ffd45a",1,"#fff4a6"],"circle-radius":["interpolate",["linear"],["zoom"],0,["interpolate",["linear"],["get","intensity"],.2,2,1,7.5],5,["interpolate",["linear"],["get","intensity"],.2,4,1,14]],"circle-blur":.7,"circle-opacity":["interpolate",["linear"],["get","intensity"],.2,.68,1,1]}});
      map.addLayer({id:"city-lights-core",type:"circle",source:"city-lights",maxzoom:7,filter:[">=",["get","intensity"],.42],paint:{"circle-color":"#fffbd4","circle-radius":["interpolate",["linear"],["zoom"],0,["interpolate",["linear"],["get","intensity"],.42,.6,1,1.5],5,["interpolate",["linear"],["get","intensity"],.42,1.4,1,3.2]],"circle-opacity":["interpolate",["linear"],["get","intensity"],.42,.82,1,1]}});
      map.addSource("demand-heat",{type:"geojson",data:heatData(destinationsRef.current,filterRef.current)});
      map.addLayer({id:"demand-heat",type:"heatmap",source:"demand-heat",maxzoom:10,paint:{"heatmap-weight":["get","intensity"],"heatmap-intensity":["interpolate",["linear"],["zoom"],0,.8,5,1.7],"heatmap-radius":["interpolate",["linear"],["zoom"],0,22,5,42,9,70],"heatmap-opacity":["interpolate",["linear"],["zoom"],0,.62,6,.42,10,0],"heatmap-color":["interpolate",["linear"],["heatmap-density"],0,"rgba(0,100,210,0)",.25,"#17a9ff",.5,"#46d68c",.72,"#ffd54a",1,"#ff5a36"]}});
      markerRefs.current=renderDemand(map,markerRefs.current,destinationsRef.current,filterRef.current);
      setSolarTime(now);solarTimer=window.setInterval(refreshSolar,60000);
      window.clearTimeout(failureTimer);setReady(true);setError(false);scheduleSpin(1200);
    });
    map.on("mousedown",pauseForExploration);map.on("touchstart",pauseForExploration);map.on("wheel",pauseForExploration);
    return()=>{disposed=true;window.clearTimeout(failureTimer);window.clearTimeout(spinTimer);window.clearInterval(solarTimer);for(const marker of markerRefs.current)marker.remove();markerRefs.current=[];map.remove();mapRef.current=null;};
  },[]);

  useEffect(()=>{
    destinationsRef.current=destinations;filterRef.current=filter;
    if(ready&&mapRef.current)markerRefs.current=renderDemand(mapRef.current,markerRefs.current,destinations,filter);
  },[destinations,filter,ready]);

  useEffect(()=>{
    const map=mapRef.current;if(!ready||!map||!focusCountry)return;
    const points=filteredDestinations(destinations,filter).filter(destination=>destination.country===focusCountry);
    if(!points.length)return;
    const longitudes=points.map(point=>point.longitude!),latitudes=points.map(point=>point.latitude!),west=Math.min(...longitudes),east=Math.max(...longitudes),south=Math.min(...latitudes),north=Math.max(...latitudes);
    if(points.length===1||Math.abs(east-west)<.05&&Math.abs(north-south)<.05)map.flyTo({center:[longitudes[0],latitudes[0]],zoom:4.2,duration:1400});
    else map.fitBounds([[west,south],[east,north]],{padding:70,maxZoom:5,duration:1400});
  },[destinations,filter,focusCountry,ready]);

  const showWholeWorld=()=>{onClearCountry?.();mapRef.current?.easeTo({center:[-28,12],zoom:1.05,pitch:0,bearing:0,duration:1200});};
  const toggleSpin=()=>{const next=!spinRef.current;spinRef.current=next;setSpinning(next);if(next){onClearCountry?.();if(mapRef.current){const center=mapRef.current.getCenter();mapRef.current.easeTo({center:[center.lng-1,center.lat],duration:500});}}};

  return <div ref={frame} className="ownerMapFrame ownerWorldGlobe" data-filter={filter}>
    <div ref={container} className="ownerMapCanvas" role="application" aria-label="Globo mundial 3D con mapa de calor de pedidos. Arrastra para rotar y usa la rueda o los controles para acercar y alejar."/>
    <div className="ownerGlobeGuide" aria-hidden="true"><span>DÍA Y NOCHE · {solarClock} PERÚ</span><b>{focusCountry?`Viendo ${focusCountry}`:"Arrastra para girar"}</b><small>Luces doradas: ciudades en horario nocturno</small></div>
    <div className="ownerGlobeFilters" role="group" aria-label="Filtrar pedidos del globo por estado">{filters.map(option=><button key={option.key} type="button" aria-label={option.label} aria-pressed={filter===option.key} onClick={()=>setFilter(option.key)}>{option.short}</button>)}</div>
    <div className="ownerGlobeActions"><button type="button" onClick={showWholeWorld}>Ver todo el mundo</button><button type="button" aria-pressed={spinning} onClick={toggleSpin}>{spinning?"Pausar giro":"Activar giro"}</button></div>
    {ready&&visibleCount===0&&<span className="ownerGlobeEmpty" role="status">No hay pedidos con este estado en el periodo elegido.</span>}
    {!ready&&<span className="ownerMapStatus" role="status">{error?"No se pudo iniciar el globo 3D. Revisa la conexión e inténtalo otra vez.":"Preparando el globo 3D…"}</span>}
  </div>;
}
