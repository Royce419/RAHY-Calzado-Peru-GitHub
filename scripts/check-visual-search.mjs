import {readFileSync,writeFileSync} from 'node:fs';
import path from 'node:path';import vm from 'node:vm';import ts from 'typescript';import sharp from 'sharp';
import {AutoProcessor,CLIPVisionModelWithProjection,RawImage,env} from '@huggingface/transformers';
import {normalizeVector,rankVisualMatches,similarityPercent,VISUAL_MODEL} from '../lib/visual-search/core.ts';
import {photoViews} from '../lib/visual-search/views.ts';
const modules=new Map();
function load(file){file=path.resolve(file);if(modules.has(file))return modules.get(file);const exports={};modules.set(file,exports);vm.runInNewContext(ts.transpileModule(readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,{exports,require:name=>load(path.resolve(path.dirname(file),name+'.ts'))});return exports;}
const {manualOrderCatalog}=load('lib/manual-order-catalog.ts');
const variants=manualOrderCatalog.flatMap(p=>p.colors.map(c=>({productId:p.id,color:c.name,image:c.image||p.image})));
const entries=JSON.parse(readFileSync('public/visual-search/catalog-v1.json')).entries;
env.cacheDir=path.resolve('.sites-runtime/visual-model');
const processor=await AutoProcessor.from_pretrained(VISUAL_MODEL);
const model=await CLIPVisionModelWithProjection.from_pretrained(VISUAL_MODEL,{dtype:'q8',session_options:{intraOpNumThreads:2}});
async function embed(image){const {image_embeds}=await model(await processor(image));return normalizeVector(image_embeds.data);}
async function square(image,size=512){const buffer=await image.toSharp().resize(size,size,{fit:'contain',background:'#fff'}).png().toBuffer();return RawImage.fromBlob(new Blob([buffer]));}
const a=await sharp('public/catalog/hombre-individual/sport/p7-v2.webp').resize(240,280,{fit:'cover'}).toBuffer();
const b=await sharp('public/catalog/hombre-individual/sport/p7-v4.webp').resize(240,280,{fit:'cover'}).toBuffer();
await sharp({create:{width:340,height:600,channels:3,background:'#d5d1c6'}}).composite([{input:a,left:50,top:15},{input:b,left:50,top:305}]).jpeg({quality:65}).toFile('/tmp/rahy-oufusen-collage.jpg');
const cases=[['Oufusen collage','/tmp/rahy-oufusen-collage.jpg',25],['Oufusen original','public/catalog/hombre-individual/sport/p7-v2.webp',25],['GP','public/catalog/hombre-white/gp-white.png',1],['Colorado','public/catalog/hombre-variants/colorado/negro.webp',7]];
let failures=0;const report=[];
for(const [label,file,expected] of cases){
 const image=await RawImage.read(file);const old=await embed(await square(image));
 const queries=[];
 for(const box of photoViews(image.width,image.height)){
  const view=await image.crop([Math.floor(box[0]*image.width),Math.floor(box[1]*image.height),Math.ceil(box[2]*image.width)-1,Math.ceil(box[3]*image.height)-1]);queries.push(await embed(await square(view)));
 }
 const before=rankVisualMatches(old,entries.filter(e=>!e.reference||e.reference===e.image),variants);
 const after=rankVisualMatches(queries,entries,variants);
 const result={label,expected,before:before.slice(0,3).map(m=>[m.productId,similarityPercent(m.score)]),after:after.slice(0,3).map(m=>[m.productId,similarityPercent(m.score)])};report.push(result);console.log(JSON.stringify(result));if(after[0]?.productId!==expected)failures++;
}
writeFileSync('/tmp/rahy-photo-benchmark.json',JSON.stringify(report,null,2));await model.dispose();process.exitCode=failures?1:0;
