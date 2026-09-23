import {AutoProcessor,CLIPVisionModelWithProjection,RawImage,env} from '@huggingface/transformers';
import {normalizeVector,rankVisualMatches,VISUAL_MODEL,VISUAL_INDEX_VERSION,type VisualEntry,type VisualVariant} from './core';
env.allowLocalModels=false;
if(env.backends.onnx.wasm){env.backends.onnx.wasm.numThreads=1;env.backends.onnx.wasm.proxy=false;}
let loaded:Promise<Awaited<ReturnType<typeof initialize>>>|undefined;
let entries:VisualEntry[]=[];
const progress=(message:string)=>self.postMessage({type:'progress',message});
async function initialize(){
 progress('Preparando el buscador. La primera vez puede tardar unos momentos…');
 const [processor,model,response]=await Promise.all([
  AutoProcessor.from_pretrained(VISUAL_MODEL),
  CLIPVisionModelWithProjection.from_pretrained(VISUAL_MODEL,{dtype:'q8',device:'wasm',progress_callback:event=>{
   if(event.status==='progress'&&event.file.endsWith('.onnx'))progress(`Preparando buscador: ${Math.round(event.progress)}%`);
  }}),fetch('/visual-search/catalog-v1.json'),
 ]);
 if(!response.ok)throw new Error('No se pudo cargar el catálogo visual. Vuelve a intentarlo.');
 const index=await response.json();
 if(index.version!==VISUAL_INDEX_VERSION||index.model!==VISUAL_MODEL||!Array.isArray(index.entries))throw new Error('Actualiza la página para cargar el buscador.');
 entries=index.entries;
 return {processor,model};
}
self.onmessage=async(event:MessageEvent<{file:Blob;variants:VisualVariant[]}>)=>{
 try{
  loaded??=initialize().catch(error=>{loaded=undefined;throw error;});
  const {processor,model}=await loaded;
  const embed=async(image:RawImage)=>{const {image_embeds}=await model(await processor(image));return normalizeVector(image_embeds.data as Float32Array);};
  progress('Analizando tu foto…');
  const query=await embed(await RawImage.fromBlob(event.data.file));
  const missing=[...new Set(event.data.variants.map(item=>item.image))].filter(image=>!entries.some(entry=>entry.image===image));
  let skipped=0;
  for(const [index,image] of missing.entries()){
   progress(`Comparando modelos nuevos: ${index+1} de ${missing.length}…`);
   try{entries.push({image,vector:await embed(await RawImage.read(image))});}catch{skipped++;}
  }
  const matches=rankVisualMatches(query,entries,event.data.variants);
  self.postMessage({type:'results',matches,skipped});
 }catch(error){self.postMessage({type:'error',message:error instanceof Error?error.message:'No se pudo analizar la foto. Vuelve a intentarlo.'});}
};
