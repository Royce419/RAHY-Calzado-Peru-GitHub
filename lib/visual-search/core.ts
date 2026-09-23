export const VISUAL_MODEL='Xenova/clip-vit-base-patch32';
export const SHAPE_MODEL='Xenova/dinov2-small';
export const VISUAL_INDEX_VERSION=2;
export const VISUAL_INDEX_URL='/visual-search/catalog-v2.json';
export type VisualEntry={image:string;vector:number[];reference?:string;shapeVector?:number[];details?:number[][];colorVector?:number[]};
export type VisualVariant={productId:number;color:string;image:string};
export type VisualMatch=VisualVariant&{score:number};
export function normalizeVector(values:ArrayLike<number>):number[]{
 const vector=Array.from(values);const norm=Math.hypot(...vector);
 if(!norm||vector.some(value=>!Number.isFinite(value)))throw new Error('No se pudo analizar la imagen.');
 return vector.map(value=>value/norm);
}
export function rankVisualMatches(query:number[]|number[][],entries:VisualEntry[],variants:VisualVariant[],limit=8,shapeQueries?:number[][],detailQueries?:number[][],queryColor?:number[]):VisualMatch[]{
 if(detailQueries){
  const baseline=rankVisualMatches(query,entries,variants,limit,shapeQueries);
  // Detailed re-ranking is reserved for weak whole-image matches.
  if((baseline[0]?.score||0)>=.6)return baseline;
 }
 const queries:number[][]=Array.isArray(query[0])?query as number[][]:[query as number[]];
 const lookup=new Map<string,number[][]>();
 for(const entry of entries){const vectors=lookup.get(entry.image)||[];vectors.push(entry.vector);lookup.set(entry.image,vectors);}
 const shapeLookup=new Map(entries.filter(entry=>entry.shapeVector&&(!entry.reference||entry.reference===entry.image)).map(entry=>[entry.image,entry.shapeVector!]));
 const best=new Map<number,VisualMatch>();
 for(const variant of variants){
  const vectors=lookup.get(variant.image);if(!vectors)continue;
  const scores=vectors.flatMap(vector=>queries.filter(view=>view.length===vector.length).map(view=>vector.reduce((sum,value,index)=>sum+value*view[index],0))).filter(Number.isFinite);
  const appearance=Math.max(...scores);
  let score=appearance;
  if(shapeQueries){
   const vector=shapeLookup.get(variant.image);if(!vector)continue;
   const shapeScores=shapeQueries.filter(view=>view.length===vector.length).map(view=>vector.reduce((sum,value,index)=>sum+value*view[index],0)).filter(Number.isFinite);
   const structure=Math.max(...shapeScores);
   // Scene references can support appearance, but cannot replace the isolated shoe's structure.
   score=.65*structure+.35*appearance;
  }
  const details=entries.find(entry=>entry.image===variant.image&&entry.details)?.details;
  if(detailQueries&&details){const local=detailSimilarity(details,detailQueries);if(Number.isFinite(local)){
    score=.65*local+.35*score;
    const color=entries.find(entry=>entry.image===variant.image&&entry.colorVector)?.colorVector;
    if(color&&queryColor)score=.8*score+.2*color.reduce((sum,value,i)=>sum+value*queryColor[i],0);
   }}
  if(!Number.isFinite(score))continue;
  const previous=best.get(variant.productId);
  if(!previous||score>previous.score)best.set(variant.productId,{...variant,score});
 }
 return [...best.values()].sort((a,b)=>b.score-a.score).slice(0,limit);
}

/** Combined visual similarity expressed on a 0–100 scale; not a calibrated probability. */
export function similarityPercent(score:number):number{return Number.isFinite(score)?Math.round(Math.max(0,Math.min(1,score))*1000)/10:0;}

// Local descriptors retain panels, elastic inserts and toe details even in a busy scene.
export function detailVectors(data:ArrayLike<number>,tokens:number,width:number,step=4):number[][] {
 const side=Math.sqrt(tokens-1);
 if(!Number.isInteger(side)||data.length!==tokens*width)throw new Error('Invalid detail tensor');
 const vectors:number[][]=[];
 for(let y=Math.floor(step/2);y<side;y+=step)for(let x=Math.floor(step/2);x<side;x+=step){
  const start=(1+y*side+x)*width;
  vectors.push(normalizeVector(Array.from({length:width},(_,i)=>data[start+i])));
 }
 return vectors;
}
export function detailSimilarity(reference:number[][],query:number[][]):number {
 const scores=reference.map(a=>Math.max(...query.filter(b=>b.length===a.length).map(b=>a.reduce((sum,value,i)=>sum+value*b[i],0)))).filter(Number.isFinite).sort((a,b)=>b-a);
 const count=Math.ceil(scores.length/2);
 return count?scores.slice(0,count).reduce((a,b)=>a+b,0)/count:NaN;
}

export function colorVector(data:ArrayLike<number>,channels=3):number[]{
 const bins=Array(15).fill(0);
 for(let i=0;i<data.length;i+=channels*4){
  const r=data[i]/255,g=data[i+1]/255,b=data[i+2]/255;
  const hi=Math.max(r,g,b),lo=Math.min(r,g,b),delta=hi-lo;
  if(hi>.92&&delta<.08)continue;
  if(delta<.08||hi<.12){bins[12+Math.min(2,Math.floor(hi*3))]++;continue;}
  let hue=hi===r?(g-b)/delta:hi===g?(b-r)/delta+2:(r-g)/delta+4;
  hue=(hue+6)%6;bins[Math.min(11,Math.floor(hue*2))]++;
 }
 return bins.some(Boolean)?normalizeVector(bins):bins;
}

/** Both photos must support a model; averaging never invents a certainty percentage. */
export function combinePhotoMatches(first:VisualMatch[],second:VisualMatch[]):VisualMatch[]{
 const lookup=new Map(second.map(match=>[match.productId,match]));
 return first.flatMap(match=>{const other=lookup.get(match.productId);return other?[{...(other.score>match.score?other:match),score:(match.score+other.score)/2}]:[];}).sort((a,b)=>b.score-a.score);
}
