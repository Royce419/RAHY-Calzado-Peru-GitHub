import {catalogReferenceBox} from '../lib/visual-search/catalog-reference.ts';
import {readFileSync,writeFileSync,existsSync,mkdirSync} from 'node:fs';
import path from 'node:path';import vm from 'node:vm';import ts from 'typescript';
import {AutoProcessor,AutoModel,CLIPVisionModelWithProjection,RawImage,env} from '@huggingface/transformers';
import {normalizeVector,VISUAL_MODEL,SHAPE_MODEL,VISUAL_INDEX_VERSION,VISUAL_INDEX_URL} from '../lib/visual-search/core.ts';
const modules=new Map();
function load(file){file=path.resolve(file);if(modules.has(file))return modules.get(file);const exports={};modules.set(file,exports);const code=ts.transpileModule(readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;vm.runInNewContext(code,{exports,require:name=>load(path.resolve(path.dirname(file),name+'.ts'))});return exports;}
const {manualOrderCatalog}=load('lib/manual-order-catalog.ts');
env.cacheDir=path.resolve('.sites-runtime/visual-model');
const processor=await AutoProcessor.from_pretrained(VISUAL_MODEL);
const model=await CLIPVisionModelWithProjection.from_pretrained(VISUAL_MODEL,{dtype:'q8',session_options:{intraOpNumThreads:2}});
const shapeProcessor=await AutoProcessor.from_pretrained(SHAPE_MODEL);
const shapeModel=await AutoModel.from_pretrained(SHAPE_MODEL,{dtype:'q8',session_options:{intraOpNumThreads:2}});
const sources=[...new Set(manualOrderCatalog.flatMap(product=>product.colors.map(color=>color.image||product.image)))];
mkdirSync('public/visual-search',{recursive:true});
const target='public'+VISUAL_INDEX_URL;
const previous=existsSync(target)?JSON.parse(readFileSync(target,'utf8')):null;
const entries=previous?.model===VISUAL_MODEL&&previous?.version===VISUAL_INDEX_VERSION&&previous?.shapeModel===SHAPE_MODEL?previous.entries.filter(entry=>sources.includes(entry.image)):[];
const references=sources.flatMap(image=>{
 const original=image.replace(/^\/catalog\/(?:hombre|dama)-sport-white\//,'/catalog/hombre-individual/sport/');
 return [{image,reference:image},...(original!==image&&existsSync(path.resolve('public',original.slice(1)))?[{image,reference:original}]:[])];
});
for(const [index,{image,reference}] of references.entries()){
 const existing=entries.find(entry=>entry.image===image&&(entry.reference||entry.image)===reference);
 if(existing&&(reference!==image||existing.shapeVector))continue;
 let photo=await RawImage.read(path.resolve('public',new URL(reference,'https://rahy-peru.com').pathname.slice(1)));
 const box=catalogReferenceBox(reference);if(box)photo=await photo.crop([Math.floor(box[0]*photo.width),Math.floor(box[1]*photo.height),Math.ceil(box[2]*photo.width)-1,Math.ceil(box[3]*photo.height)-1]);
 const entry=existing||{image,reference,vector:normalizeVector((await model(await processor(photo))).image_embeds.data).map(value=>Math.round(value*1e6)/1e6)};
 if(reference===image){const output=await shapeModel(await shapeProcessor(photo));const tensor=output.last_hidden_state;entry.shapeVector=normalizeVector(tensor.data.slice(0,tensor.dims[2])).map(value=>Math.round(value*1e6)/1e6);}
 if(!existing)entries.push(entry);
 writeFileSync(target,JSON.stringify({version:VISUAL_INDEX_VERSION,model:VISUAL_MODEL,shapeModel:SHAPE_MODEL,entries}));
 if(index%20===0)console.log(`${index+1}/${references.length} catalog photos indexed`);
}
console.log(`Ready: ${entries.length} images, ${manualOrderCatalog.length} models`);
await model.dispose();await shapeModel.dispose();
