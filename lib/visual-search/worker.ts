import {photoViews} from './views';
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
  }}),fetch('/visual-search/catalog-v1.json',{cache:'no-store'}),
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
  const original=await RawImage.fromBlob(event.data.file);
  const views=photoViews(original.width,original.height);
  const query:number[][]=[];
  for(const [index,box] of views.entries()){
   progress(`Analizando detalles del calzado: ${index+1} de ${views.length}…`);
   const view=await original.crop([Math.floor(box[0]*original.width),Math.floor(box[1]*original.height),Math.ceil(box[2]*original.width)-1,Math.ceil(box[3]*original.height)-1]);
   // Preserve the complete shoe instead of CLIP's default center crop.
   const rgb=view.rgb(),size=Math.max(rgb.width,rgb.height),pixels=new Uint8ClampedArray(size*size*3).fill(255);
   const left=Math.floor((size-rgb.width)/2),top=Math.floor((size-rgb.height)/2);
   for(let y=0;y<rgb.height;y++)pixels.set(rgb.data.subarray(y*rgb.width*3,(y+1)*rgb.width*3),((y+top)*size+left)*3);
   query.push(await embed(new RawImage(pixels,size,size,3)));
  }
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
