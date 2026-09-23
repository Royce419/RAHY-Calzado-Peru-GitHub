export const VISUAL_MODEL='Xenova/clip-vit-base-patch32';
export const VISUAL_INDEX_VERSION=1;
export type VisualEntry={image:string;vector:number[]};
export type VisualVariant={productId:number;color:string;image:string};
export type VisualMatch=VisualVariant&{score:number};
export function normalizeVector(values:ArrayLike<number>):number[]{
 const vector=Array.from(values);const norm=Math.hypot(...vector);
 if(!norm||vector.some(value=>!Number.isFinite(value)))throw new Error('No se pudo analizar la imagen.');
 return vector.map(value=>value/norm);
}
export function rankVisualMatches(query:number[],entries:VisualEntry[],variants:VisualVariant[],limit=8):VisualMatch[]{
 const lookup=new Map(entries.map(entry=>[entry.image,entry.vector]));
 const best=new Map<number,VisualMatch>();
 for(const variant of variants){
  const vector=lookup.get(variant.image);if(!vector||vector.length!==query.length)continue;
  const score=vector.reduce((sum,value,index)=>sum+value*query[index],0);
  if(!Number.isFinite(score))continue;
  const previous=best.get(variant.productId);
  if(!previous||score>previous.score)best.set(variant.productId,{...variant,score});
 }
 return [...best.values()].sort((a,b)=>b.score-a.score).slice(0,limit);
}
