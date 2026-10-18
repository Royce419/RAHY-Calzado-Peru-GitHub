/** Umbrales de planificación; una cuota sin confirmar nunca se presenta como contratada. */
export function storageCapacity(bytes:number,configured?:string){
 const parsed=Number(configured);
 const confirmed=Boolean(configured?.trim()&&Number.isFinite(parsed)&&parsed>0);
 const quotaBytes=(confirmed?parsed:1)*1_000_000_000;
 const percent=Math.round(bytes/quotaBytes*1000)/10;
 return {bytes,quotaBytes,confirmed,percent,level:bytes>=quotaBytes*.85?'critical':bytes>=quotaBytes*.70?'warning':'normal'} as const;
}
