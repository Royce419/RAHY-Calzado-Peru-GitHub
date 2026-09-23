import {catalogReferenceBox} from './catalog-reference';
import {photoViews} from './views';
import {AutoProcessor,AutoModel,CLIPVisionModelWithProjection,RawImage,env} from '@huggingface/transformers';
import {colorVector,detailVectors,normalizeVector,rankVisualMatches,VISUAL_MODEL,SHAPE_MODEL,VISUAL_INDEX_VERSION,VISUAL_INDEX_URL,type VisualEntry,type VisualVariant} from './core';
env.allowLocalModels=false;
if(env.backends.onnx.wasm){env.backends.onnx.wasm.numThreads=1;env.backends.onnx.wasm.proxy=false;}
let loaded:Promise<Awaited<ReturnType<typeof initialize>>>|undefined;
let entries:VisualEntry[]=[];
const progress=(message:string)=>self.postMessage({type:'progress',message});
async function initialize(){
 progress('Preparando el buscador. La primera vez puede tardar unos momentos…');
 const [processor,model,shapeProcessor,shapeModel,response,detailResponse,colorResponse]=await Promise.all([
  AutoProcessor.from_pretrained(VISUAL_MODEL),
  CLIPVisionModelWithProjection.from_pretrained(VISUAL_MODEL,{dtype:'q8',device:'wasm',progress_callback:event=>{
   if(event.status==='progress'&&event.file.endsWith('.onnx'))progress(`Preparando buscador: ${Math.round(event.progress)}%`);
  }}),
  AutoProcessor.from_pretrained(SHAPE_MODEL),
  AutoModel.from_pretrained(SHAPE_MODEL,{dtype:'q8',device:'wasm',progress_callback:event=>{if(event.status==='progress'&&event.file.endsWith('.onnx'))progress(`Preparando comparación de detalles: ${Math.round(event.progress)}%`);}}),
  fetch(VISUAL_INDEX_URL,{cache:'no-store'}),
  fetch('/visual-search/details-v1.json'),
  fetch('/visual-search/colors-v1.json'),
 ]);
 if(!response.ok)throw new Error('No se pudo cargar el catálogo visual. Vuelve a intentarlo.');
 const index=await response.json();
 if(index.version!==VISUAL_INDEX_VERSION||index.model!==VISUAL_MODEL||index.shapeModel!==SHAPE_MODEL||!Array.isArray(index.entries))throw new Error('Actualiza la página para cargar el buscador.');
 if(!detailResponse.ok||!colorResponse.ok)throw new Error("No se pudieron cargar los detalles del catálogo.");
 const details=await detailResponse.json() as Record<string,number[][]>;
 const colors=await colorResponse.json() as Record<string,number[]>;
 entries=index.entries.map((entry:VisualEntry)=>({...entry,details:details[entry.image]?.map(normalizeVector),colorVector:colors[entry.image]}));
 return {processor,model,shapeProcessor,shapeModel};
}
self.onmessage=async(event:MessageEvent<{file:Blob;variants:VisualVariant[]}>)=>{
 try{
  loaded??=initialize().catch(error=>{loaded=undefined;throw error;});
  const {processor,model,shapeProcessor,shapeModel}=await loaded;
  let queryDetails:number[][]|undefined;
  const embedShape=async(image:RawImage,capture=false)=>{const output=await shapeModel(await shapeProcessor(image));const tensor=output.last_hidden_state;if(capture)queryDetails=(queryDetails||[]).concat(detailVectors(tensor.data as Float32Array,tensor.dims[1],tensor.dims[2],2));return normalizeVector(tensor.data.slice(0,tensor.dims[2]) as Float32Array);};
  const embed=async(image:RawImage)=>{const {image_embeds}=await model(await processor(image));return normalizeVector(image_embeds.data as Float32Array);};
  progress('Analizando tu foto…');
  const original=await RawImage.fromBlob(event.data.file);
  const views=photoViews(original.width,original.height);
  const query:number[][]=[],shapeQueries:number[][]=[];
  for(const [index,box] of views.entries()){
   progress(`Analizando detalles del calzado: ${index+1} de ${views.length}…`);
   const view=await original.crop([Math.floor(box[0]*original.width),Math.floor(box[1]*original.height),Math.ceil(box[2]*original.width)-1,Math.ceil(box[3]*original.height)-1]);
   shapeQueries.push(await embedShape(view,true));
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
   try{let photo=await RawImage.read(image);const box=catalogReferenceBox(image);if(box)photo=await photo.crop([Math.floor(box[0]*photo.width),Math.floor(box[1]*photo.height),Math.ceil(box[2]*photo.width)-1,Math.ceil(box[3]*photo.height)-1]);const output=await shapeModel(await shapeProcessor(photo));const t=output.last_hidden_state;entries.push({image,vector:await embed(photo),shapeVector:normalizeVector(t.data.slice(0,t.dims[2]) as Float32Array),details:detailVectors(t.data as Float32Array,t.dims[1],t.dims[2]),colorVector:colorVector(photo.rgb().data)});}catch{skipped++;}
  }
  const matches=rankVisualMatches(query,entries,event.data.variants,event.data.variants.length,shapeQueries,queryDetails,colorVector(original.rgb().data));
  self.postMessage({type:'results',matches,skipped});
 }catch(error){self.postMessage({type:'error',message:error instanceof Error?error.message:'No se pudo analizar la foto. Vuelve a intentarlo.'});}
};
