export const VISUAL_MODEL='Xenova/clip-vit-base-patch32';
export const VISUAL_INDEX_VERSION=1;
export type VisualEntry={image:string;vector:number[];reference?:string};
export type VisualVariant={productId:number;color:string;image:string};
export type VisualMatch=VisualVariant&{score:number};
export function normalizeVector(values:ArrayLike<number>):number[]{
 const vector=Array.from(values);const norm=Math.hypot(...vector);
 if(!norm||vector.some(value=>!Number.isFinite(value)))throw new Error('No se pudo analizar la imagen.');
 return vector.map(value=>value/norm);
}
export function rankVisualMatches(query:number[]|number[][],entries:VisualEntry[],variants:VisualVariant[],limit=8):VisualMatch[]{
 const queries:number[][]=Array.isArray(query[0])?query as number[][]:[query as number[]];
 const lookup=new Map<string,number[][]>();
 for(const entry of entries){const vectors=lookup.get(entry.image)||[];vectors.push(entry.vector);lookup.set(entry.image,vectors);}
 const best=new Map<number,VisualMatch>();
 for(const variant of variants){
  const vectors=lookup.get(variant.image);if(!vectors)continue;
  const scores=vectors.flatMap(vector=>queries.filter(view=>view.length===vector.length).map(view=>vector.reduce((sum,value,index)=>sum+value*view[index],0))).filter(Number.isFinite);
  const score=Math.max(...scores);
  if(!Number.isFinite(score))continue;
  const previous=best.get(variant.productId);
  if(!previous||score>previous.score)best.set(variant.productId,{...variant,score});
 }
 return [...best.values()].sort((a,b)=>b.score-a.score).slice(0,limit);
}

/** Cosine similarity expressed on a 0–100 scale; not a calibrated probability. */
export function similarityPercent(score:number):number{return Number.isFinite(score)?Math.round(Math.max(0,Math.min(1,score))*1000)/10:0;}
