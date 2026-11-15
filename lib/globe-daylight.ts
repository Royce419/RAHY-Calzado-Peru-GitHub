import type {FeatureCollection,Point,Polygon} from "geojson";

export type SolarPosition={declination:number;subsolarLongitude:number};
type CityLight=[name:string,country:string,longitude:number,latitude:number,intensity:number];

const radians=(degrees:number)=>degrees*Math.PI/180;
const degrees=(radiansValue:number)=>radiansValue*180/Math.PI;
const normalizeLongitude=(longitude:number)=>((longitude+540)%360)-180;
const clamp=(value:number,minimum:number,maximum:number)=>Math.min(maximum,Math.max(minimum,value));

const cityLights:CityLight[]=[
  ["Lima","Perú",-77.04,-12.05,1],["Bogotá","Colombia",-74.07,4.71,.95],["Quito","Ecuador",-78.47,-.18,.72],["Guayaquil","Ecuador",-79.9,-2.17,.68],["Caracas","Venezuela",-66.9,10.48,.72],["Santiago","Chile",-70.67,-33.45,.92],["Buenos Aires","Argentina",-58.38,-34.6,1],["São Paulo","Brasil",-46.63,-23.55,1],["Río de Janeiro","Brasil",-43.17,-22.91,.95],["Brasilia","Brasil",-47.88,-15.79,.72],["Montevideo","Uruguay",-56.16,-34.9,.62],["Asunción","Paraguay",-57.58,-25.26,.56],["La Paz","Bolivia",-68.15,-16.5,.58],["Ciudad de México","México",-99.13,19.43,1],["Monterrey","México",-100.32,25.69,.75],["Nueva York","Estados Unidos",-74.01,40.71,1],["Los Ángeles","Estados Unidos",-118.24,34.05,1],["Chicago","Estados Unidos",-87.63,41.88,.9],["Miami","Estados Unidos",-80.19,25.76,.76],["Toronto","Canadá",-79.38,43.65,.86],["Vancouver","Canadá",-123.12,49.28,.68],["La Habana","Cuba",-82.37,23.11,.55],["Santo Domingo","República Dominicana",-69.93,18.49,.58],["Ciudad de Guatemala","Guatemala",-90.51,14.63,.55],["San José","Costa Rica",-84.09,9.93,.5],["Ciudad de Panamá","Panamá",-79.52,8.98,.54],
  ["Londres","Reino Unido",-.13,51.51,1],["París","Francia",2.35,48.86,1],["Madrid","España",-3.7,40.42,.86],["Lisboa","Portugal",-9.14,38.72,.66],["Berlín","Alemania",13.41,52.52,.87],["Roma","Italia",12.5,41.9,.83],["Milán","Italia",9.19,45.46,.8],["Ámsterdam","Países Bajos",4.9,52.37,.72],["Bruselas","Bélgica",4.35,50.85,.68],["Viena","Austria",16.37,48.21,.67],["Varsovia","Polonia",21.01,52.23,.68],["Praga","Chequia",14.44,50.08,.64],["Estambul","Turquía",28.98,41.01,.93],["Atenas","Grecia",23.73,37.98,.63],["Moscú","Rusia",37.62,55.76,1],["San Petersburgo","Rusia",30.34,59.93,.75],["Kyiv","Ucrania",30.52,50.45,.68],["Estocolmo","Suecia",18.07,59.33,.62],["Oslo","Noruega",10.75,59.91,.55],["Helsinki","Finlandia",24.94,60.17,.54],
  ["El Cairo","Egipto",31.24,30.04,.93],["Lagos","Nigeria",3.38,6.52,.86],["Accra","Ghana",-.19,5.56,.54],["Nairobi","Kenia",36.82,-1.29,.66],["Adís Abeba","Etiopía",38.76,8.98,.57],["Johannesburgo","Sudáfrica",28.05,-26.2,.78],["Ciudad del Cabo","Sudáfrica",18.42,-33.93,.68],["Casablanca","Marruecos",-7.59,33.57,.62],["Argel","Argelia",3.06,36.75,.58],["Túnez","Túnez",10.18,36.81,.52],["Luanda","Angola",13.23,-8.84,.56],
  ["Dubái","Emiratos Árabes Unidos",55.27,25.2,.9],["Riad","Arabia Saudita",46.68,24.71,.79],["Tel Aviv","Israel",34.78,32.09,.7],["Teherán","Irán",51.39,35.69,.85],["Nueva Delhi","India",77.21,28.61,1],["Mumbai","India",72.88,19.08,1],["Bangalore","India",77.59,12.97,.9],["Karachi","Pakistán",67.01,24.86,.91],["Daca","Bangladés",90.41,23.81,.92],["Bangkok","Tailandia",100.5,13.76,.92],["Singapur","Singapur",103.82,1.35,.86],["Yakarta","Indonesia",106.85,-6.21,1],["Manila","Filipinas",120.98,14.6,.93],["Hanói","Vietnam",105.84,21.03,.73],["Ho Chi Minh","Vietnam",106.63,10.82,.84],["Pekín","China",116.41,39.9,1],["Shanghái","China",121.47,31.23,1],["Hong Kong","China",114.17,22.32,.87],["Seúl","Corea del Sur",126.98,37.57,1],["Tokio","Japón",139.69,35.69,1],["Osaka","Japón",135.5,34.69,.85],["Taipéi","Taiwán",121.57,25.03,.8],
  ["Sídney","Australia",151.21,-33.87,.9],["Melbourne","Australia",144.96,-37.81,.85],["Perth","Australia",115.86,-31.95,.62],["Auckland","Nueva Zelanda",174.76,-36.85,.58]
];

export function solarPosition(at:Date):SolarPosition{
  const julianDay=at.getTime()/86400000+2440587.5;
  const days=julianDay-2451545;
  const meanLongitude=radians((280.46+.9856474*days)%360);
  const meanAnomaly=radians((357.528+.9856003*days)%360);
  const eclipticLongitude=meanLongitude+radians(1.915)*Math.sin(meanAnomaly)+radians(.02)*Math.sin(2*meanAnomaly);
  const obliquity=radians(23.439-.0000004*days);
  const declination=Math.asin(Math.sin(obliquity)*Math.sin(eclipticLongitude));
  const rightAscension=Math.atan2(Math.cos(obliquity)*Math.sin(eclipticLongitude),Math.cos(eclipticLongitude));
  const siderealDegrees=280.16+360.9856235*days;
  return {declination,subsolarLongitude:normalizeLongitude(degrees(rightAscension)-siderealDegrees)};
}

export function solarAltitude(latitude:number,longitude:number,at:Date){
  return solarAltitudeAtPosition(latitude,longitude,solarPosition(at));
}

export function solarAltitudeAtPosition(latitude:number,longitude:number,sun:SolarPosition){
  const lat=radians(latitude),hourAngle=radians(normalizeLongitude(longitude-sun.subsolarLongitude));
  return degrees(Math.asin(Math.sin(lat)*Math.sin(sun.declination)+Math.cos(lat)*Math.cos(sun.declination)*Math.cos(hourAngle)));
}

export const nightDarkness=(latitude:number,longitude:number,at:Date)=>clamp((8-solarAltitude(latitude,longitude,at))/26,0,1);

function pointOnGlobe(latitude:number,longitude:number,distance:number,bearing:number):[number,number]{
  const lat=radians(latitude),lon=radians(longitude),arc=radians(distance),course=radians(bearing);
  const nextLat=Math.asin(Math.sin(lat)*Math.cos(arc)+Math.cos(lat)*Math.sin(arc)*Math.cos(course));
  let nextLon=degrees(lon+Math.atan2(Math.sin(course)*Math.sin(arc)*Math.cos(lat),Math.cos(arc)-Math.sin(lat)*Math.sin(nextLat)));
  while(nextLon-longitude>180)nextLon-=360;while(nextLon-longitude<-180)nextLon+=360;
  return [nextLon,degrees(nextLat)];
}

export function nightMaskData(at:Date,segments=96):FeatureCollection<Polygon,{darkness:number}>{
  const features:FeatureCollection<Polygon,{darkness:number}>["features"]=[];
  const sun=solarPosition(at),centerLatitude=-degrees(sun.declination),centerLongitude=normalizeLongitude(sun.subsolarLongitude+180);
  const outerRadius=98;
  for(let radius=0;radius<outerRadius;){
    const nextRadius=Math.min(outerRadius,radius+(radius<72?4:1));
    const darkness=clamp((98-(radius+nextRadius)/2)/26,0,1);
    for(let index=0;index<segments;index++){
      const firstBearing=index/segments*360,secondBearing=(index+1)/segments*360;
      const innerFirst=pointOnGlobe(centerLatitude,centerLongitude,radius,firstBearing),outerFirst=pointOnGlobe(centerLatitude,centerLongitude,nextRadius,firstBearing),outerSecond=pointOnGlobe(centerLatitude,centerLongitude,nextRadius,secondBearing),innerSecond=pointOnGlobe(centerLatitude,centerLongitude,radius,secondBearing);
      features.push({type:"Feature",properties:{darkness},geometry:{type:"Polygon",coordinates:[[innerFirst,outerFirst,outerSecond,innerSecond,innerFirst]]}});
    }
    radius=nextRadius;
  }
  return {type:"FeatureCollection",features};
}

export function cityLightsData(at:Date):FeatureCollection<Point,{name:string;country:string;intensity:number}>{
  const features:FeatureCollection<Point,{name:string;country:string;intensity:number}>["features"]=[];
  for(const [name,country,longitude,latitude,intensity] of cityLights){
    if(solarAltitude(latitude,longitude,at)>=-4)continue;
    features.push({type:"Feature",properties:{name,country,intensity},geometry:{type:"Point",coordinates:[longitude,latitude]}});
    const seed=[...name].reduce((sum,character)=>sum+character.codePointAt(0)!,0),satellites=Math.round(3+intensity*7);
    for(let index=0;index<satellites;index++){
      const angle=radians((seed*47+index*137.5)%360),distance=.07+(index%satellites)/satellites*(.2+.3*intensity),longitudeScale=Math.max(.3,Math.cos(radians(latitude)));
      features.push({type:"Feature",properties:{name,country,intensity:Math.max(.2,intensity*(.68-index/satellites*.38))},geometry:{type:"Point",coordinates:[normalizeLongitude(longitude+Math.cos(angle)*distance/longitudeScale),latitude+Math.sin(angle)*distance]}});
    }
  }
  return {type:"FeatureCollection",features};
}
