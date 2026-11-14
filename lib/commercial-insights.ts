import {destinationKey,orderDestination,type DestinationSource} from "./order-destination";

export type CommercialOrder = {status:string;shipping_status:string;items_json:string;created_at:string;shalom_agency?:string;total_cents:number;destination_country?:string;destination_department?:string;destination_province?:string;destination_district?:string;destination_agency_id?:number|null;destination_latitude?:number|null;destination_longitude?:number|null;destination_source?:DestinationSource};
export type CommercialPeriodKey = "day"|"week"|"month"|"quarter"|"year"|"all";
export type DemandFilterKey = "all"|"due"|"packing"|"transit"|"delivered";
export type DestinationDemand = Record<DemandFilterKey,{orders:number;pairs:number}>;
export type RankedProduct = {key:string;label:string;model:string;code:string;pairs:number;orders:number};
export type RankedDestination = {key:string;label:string;detail:string;orders:number;pairs:number;verified:boolean;country:string;latitude:number|null;longitude:number|null;percentage:number;demand:DestinationDemand};
export type CountryShare = {country:string;orders:number;pairs:number;percentage:number};
export type CommercialSnapshot = {label:string;range:string;includedOrders:number;pairs:number;amount:number;malformed:number;topProducts:RankedProduct[];topDestinations:RankedDestination[];mapDestinations:RankedDestination[];countries:CountryShare[];mappedOrders:number;unmappedOrders:number};

type ProductAccumulator=RankedProduct&{labelAt:string};
type DestinationAccumulator=Omit<RankedDestination,"percentage"|"latitude"|"longitude">&{latitudeTotal:number;longitudeTotal:number;locatedOrders:number};

const normalizedKey=destinationKey;
const dayMs=86_400_000;
function limaDate(now:Date){
  const values=Object.fromEntries(new Intl.DateTimeFormat("en-CA",{timeZone:"America/Lima",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(now).map(part=>[part.type,part.value]));
  return {year:Number(values.year),month:Number(values.month),day:Number(values.day)};
}
function peruStart(year:number,month:number,day:number){return Date.parse(`${String(year).padStart(4,"0")}-${String(month).padStart(2,"0")}-${String(day).padStart(2,"0")}T00:00:00-05:00`);}
function utcParts(value:number){const date=new Date(value);return {year:date.getUTCFullYear(),month:date.getUTCMonth()+1,day:date.getUTCDate()};}
function rangeLabel(start:number|null,now:number){
  if(start===null)return "Todo el historial registrado";
  const format=new Intl.DateTimeFormat("es-PE",{timeZone:"America/Lima",day:"2-digit",month:"short",year:"numeric"});
  return `${format.format(new Date(start))} — ${format.format(new Date(now))}`;
}
function percentage(value:number,total:number){return total?Math.round(value/total*1000)/10:0;}
function emptyDemand():DestinationDemand{return {all:{orders:0,pairs:0},due:{orders:0,pairs:0},packing:{orders:0,pairs:0},transit:{orders:0,pairs:0},delivered:{orders:0,pairs:0}};}
function orderDemandKeys(order:CommercialOrder):DemandFilterKey[]{
  const keys:DemandFilterKey[]=["all"];
  if(/debe/i.test(order.status))keys.push("due");
  if(/empacado/i.test(order.shipping_status))keys.push("packing");
  if(/enviado|en destino/i.test(order.shipping_status))keys.push("transit");
  if(/entregado/i.test(order.shipping_status))keys.push("delivered");
  return keys;
}

function snapshot(orders:CommercialOrder[],label:string,range:string):CommercialSnapshot{
  const products=new Map<string,ProductAccumulator>();
  const destinations=new Map<string,DestinationAccumulator>();
  let includedOrders=0,pairs=0,amount=0,malformed=0;
  for(const order of orders){
    if(/cancelad|anulad|devuelt/i.test(order.status+" "+order.shipping_status))continue;
    includedOrders++;
    amount+=Number(order.total_cents)||0;
    let orderPairs=0;
    const orderProducts=new Set<string>();
    try{
      const items:unknown=JSON.parse(order.items_json);
      if(!Array.isArray(items))throw new Error("invalid");
      for(const item of items){
        const quantity=Number(item?.quantity);
        if(!Number.isInteger(quantity)||quantity<=0){malformed++;continue;}
        pairs+=quantity;orderPairs+=quantity;
        const model=typeof item?.model==="string"?item.model.trim():"",code=typeof item?.code==="string"?item.code.trim():"";
        if(!model)continue;
        const gender=typeof item?.gender==="string"?item.gender.trim():"",category=typeof item?.category==="string"?item.category.trim():"";
        const key=normalizedKey(code&&(gender||category)?`${code}|${gender}|${category}`:`${code}|${model}`);
        const current=products.get(key),latest=!current||order.created_at>=current.labelAt?{label:code?`${code} · ${model}`:model,model,code,labelAt:order.created_at}:{};
        products.set(key,current?{...current,...latest,pairs:current.pairs+quantity}:{key,label:code?`${code} · ${model}`:model,model,code,pairs:quantity,orders:0,labelAt:order.created_at});
        orderProducts.add(key);
      }
    }catch{malformed++;}
    for(const key of orderProducts){const product=products.get(key);if(product)product.orders++;}

    const parsed=orderDestination(order.shalom_agency?.trim()||"");
    const structured=order.destination_source&&order.destination_source!=="manual"&&order.destination_source!=="generic"?{...parsed,country:order.destination_country||parsed.country,department:order.destination_department||parsed.department,province:order.destination_province||parsed.province,district:order.destination_district||parsed.district,agencyId:order.destination_agency_id??parsed.agencyId,latitude:order.destination_latitude??parsed.latitude,longitude:order.destination_longitude??parsed.longitude,source:order.destination_source}:parsed;
    if(structured.source==="generic")continue;
    const country=structured.country;
    const labelText=structured.source==="directory"?structured.district:structured.source==="country"?structured.country:structured.label;
    const detail=structured.source==="directory"?`${structured.department}${structured.province!==structured.district?` · ${structured.province}`:""}`:structured.detail;
    const key=structured.source==="directory"?`official:${normalizedKey([structured.department,structured.province,structured.district].join("|"))}`:structured.source==="country"?`country:${normalizedKey(country)}`:`manual:${normalizedKey(structured.label)}`;
    const latitude=structured.latitude,longitude=structured.longitude;
    const located=Number.isFinite(latitude)&&Number.isFinite(longitude);
    const current=destinations.get(key);
    const demand=current?.demand||emptyDemand();
    for(const demandKey of orderDemandKeys(order)){demand[demandKey].orders++;demand[demandKey].pairs+=orderPairs;}
    destinations.set(key,current?{...current,demand,orders:current.orders+1,pairs:current.pairs+orderPairs,latitudeTotal:current.latitudeTotal+(located?Number(latitude):0),longitudeTotal:current.longitudeTotal+(located?Number(longitude):0),locatedOrders:current.locatedOrders+(located?1:0)}:{key,label:labelText,detail,orders:1,pairs:orderPairs,verified:structured.verified,country,demand,latitudeTotal:located?Number(latitude):0,longitudeTotal:located?Number(longitude):0,locatedOrders:located?1:0});
  }
  const rankedProducts=[...products.values()].sort((a,b)=>b.pairs-a.pairs||b.orders-a.orders||a.label.localeCompare(b.label,"es"));
  const rankedDestinations:RankedDestination[]=[...destinations.values()].map(destination=>({key:destination.key,label:destination.label,detail:destination.detail,orders:destination.orders,pairs:destination.pairs,verified:destination.verified,country:destination.country,demand:destination.demand,latitude:destination.locatedOrders?destination.latitudeTotal/destination.locatedOrders:null,longitude:destination.locatedOrders?destination.longitudeTotal/destination.locatedOrders:null,percentage:percentage(destination.orders,includedOrders)})).sort((a,b)=>b.orders-a.orders||b.pairs-a.pairs||a.label.localeCompare(b.label,"es"));
  const mapDestinations=rankedDestinations.filter(destination=>destination.latitude!==null&&destination.longitude!==null);
  const mappedOrders=mapDestinations.reduce((sum,destination)=>sum+destination.orders,0);
  const countryMap=new Map<string,{orders:number;pairs:number}>();
  for(const destination of mapDestinations){const current=countryMap.get(destination.country)||{orders:0,pairs:0};current.orders+=destination.orders;current.pairs+=destination.pairs;countryMap.set(destination.country,current);}
  const countries=[...countryMap].map(([country,total])=>({country,...total,percentage:percentage(total.orders,includedOrders)})).sort((a,b)=>b.orders-a.orders||a.country.localeCompare(b.country,"es"));
  return {label,range,includedOrders,pairs,amount,malformed,topProducts:rankedProducts.slice(0,5).map(product=>({key:product.key,label:product.label,model:product.model,code:product.code,pairs:product.pairs,orders:product.orders})),topDestinations:rankedDestinations.slice(0,5),mapDestinations,countries,mappedOrders,unmappedOrders:Math.max(0,includedOrders-mappedOrders)};
}

export function commercialPeriods(orders:CommercialOrder[],now=new Date()):Record<CommercialPeriodKey,CommercialSnapshot>{
  const nowMs=now.getTime(),today=limaDate(now),todayUtc=Date.UTC(today.year,today.month-1,today.day),weekday=new Date(todayUtc).getUTCDay(),monday=utcParts(todayUtc-((weekday+6)%7)*dayMs);
  const starts:Record<Exclude<CommercialPeriodKey,"all">,number>={
    day:peruStart(today.year,today.month,today.day),week:peruStart(monday.year,monday.month,monday.day),month:peruStart(today.year,today.month,1),quarter:peruStart(today.year,Math.floor((today.month-1)/3)*3+1,1),year:peruStart(today.year,1,1),
  };
  const eligible=orders.filter(order=>{const created=Date.parse(order.created_at);return Number.isFinite(created)&&created<=nowMs;});
  const build=(key:Exclude<CommercialPeriodKey,"all">,label:string)=>snapshot(eligible.filter(order=>Date.parse(order.created_at)>=starts[key]),label,rangeLabel(starts[key],nowMs));
  return {day:build("day","Hoy"),week:build("week","Esta semana"),month:build("month","Este mes"),quarter:build("quarter","Este trimestre"),year:build("year","Este año"),all:snapshot(eligible,"Histórico",rangeLabel(null,nowMs))};
}
