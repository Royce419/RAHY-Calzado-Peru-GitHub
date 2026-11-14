import {agencyFromValue,hasAgencyCoordinates,shalomAgencies,type ShalomAgency} from "./shalom-agencies";

export type DestinationSource="directory"|"country"|"manual"|"generic";
export type OrderDestination={country:string;department:string;province:string;district:string;agencyId:number|null;latitude:number|null;longitude:number|null;source:DestinationSource;label:string;detail:string;verified:boolean};

const foreignCountries=[
  {country:"Argentina",latitude:-38.42,longitude:-63.62},{country:"Bolivia",latitude:-16.29,longitude:-63.59},
  {country:"Brasil",latitude:-14.24,longitude:-51.93},{country:"Chile",latitude:-35.68,longitude:-71.54},
  {country:"Colombia",latitude:4.57,longitude:-74.30},{country:"Ecuador",latitude:-1.83,longitude:-78.18},
  {country:"Estados Unidos",latitude:39.78,longitude:-100.45},{country:"España",latitude:40.46,longitude:-3.75},
  {country:"México",latitude:23.63,longitude:-102.55},{country:"Panamá",latitude:8.54,longitude:-80.78},
  {country:"Paraguay",latitude:-23.44,longitude:-58.44},{country:"Uruguay",latitude:-32.52,longitude:-55.77},
  {country:"Venezuela",latitude:6.42,longitude:-66.59},
];
const genericDestinations=new Set(["shalom","delivery","presencial","online","tienda online","tienda alameda","olva courier","entrafesa"]);

export const destinationKey=(value:string)=>value.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
export const destinationTitle=(value:string)=>value.toLocaleLowerCase("es-PE").replace(/(^|[\s-])\p{L}/gu,letter=>letter.toLocaleUpperCase("es-PE"));
export function cleanDestination(value:string){return value.trim().replace(/^shalom\s*[-·:]\s*/i,"").replace(/\s*[-·:]\s*shalom$/i,"").trim();}
function recordedAgency(value:string):ShalomAgency|null{
  const exact=agencyFromValue(value);if(exact)return exact;
  const text=destinationKey(cleanDestination(value));
  const matches=shalomAgencies.filter(agency=>{
    const name=destinationKey(agency.name);
    if(text===name)return true;
    if(!text.startsWith(`${name} `))return false;
    return agency.location.split(" / ").slice(0,3).every(part=>text.includes(destinationKey(part)));
  });
  return matches.length===1?matches[0]:null;
}
function explicitForeignCountry(value:string){const text=` ${destinationKey(value)} `;return foreignCountries.find(entry=>text.includes(` ${destinationKey(entry.country)} `))||null;}

export function orderDestination(value:string):OrderDestination{
  const cleaned=cleanDestination(value||"");
  if(!cleaned||genericDestinations.has(destinationKey(cleaned)))return {country:"",department:"",province:"",district:"",agencyId:null,latitude:null,longitude:null,source:"generic",label:destinationTitle(cleaned),detail:"Destino genérico",verified:false};
  const agency=recordedAgency(value);
  if(agency){
    const [department="",province="",district=""]=agency.location.split(" / ").map(part=>part.trim());
    const located=hasAgencyCoordinates(agency);
    return {country:"Perú",department:destinationTitle(department),province:destinationTitle(province),district:destinationTitle(district),agencyId:agency.id,latitude:located?agency.latitude:null,longitude:located?agency.longitude:null,source:"directory",label:destinationTitle(district),detail:`${destinationTitle(department)}${province!==district?` · ${destinationTitle(province)}`:""}`,verified:true};
  }
  const foreign=explicitForeignCountry(cleaned);
  if(foreign)return {country:foreign.country,department:"",province:"",district:"",agencyId:null,latitude:foreign.latitude,longitude:foreign.longitude,source:"country",label:foreign.country,detail:"Destino internacional registrado",verified:false};
  return {country:"",department:"",province:"",district:"",agencyId:null,latitude:null,longitude:null,source:"manual",label:destinationTitle(cleaned),detail:"Destino registrado manualmente",verified:false};
}
