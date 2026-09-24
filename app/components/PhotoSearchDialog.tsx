'use client';
import {useEffect,useRef,useState} from 'react';
import {manualOrderCatalog,type ManualCatalogProduct} from '../../lib/manual-order-catalog';
import {catalogDisplayImage} from '../../lib/catalog-display-image';
import PhotoCrop from "./PhotoCrop";
import PhotoZoom from "./PhotoZoom";
import {combinePhotoMatches,similarityPercent,type VisualMatch} from '../../lib/visual-search/core';
import {photoAreaBox,type PhotoArea} from '../../lib/visual-search/views';
import type {PhotoSearchRequest} from './PhotoSearchButton';

export default function PhotoSearchDialog({request,onClose}:{request:PhotoSearchRequest;onClose:()=>void}){
 const dialog=useRef<HTMLDialogElement>(null),worker=useRef<Worker|null>(null),upload=useRef<HTMLInputElement>(null),camera=useRef<HTMLInputElement>(null);
 const [preview,setPreview]=useState(''),[busy,setBusy]=useState(false),[status,setStatus]=useState(''),[error,setError]=useState('');
 const [catalog,setCatalog]=useState<ManualCatalogProduct[]>(manualOrderCatalog),[results,setResults]=useState<VisualMatch[]|null>(null),[skipped,setSkipped]=useState(0);
 const originalFile=useRef<File|undefined>(undefined);
 const [area,setArea]=useState<PhotoArea>('all');
 const [catalogWarning,setCatalogWarning]=useState('');
 const [pending,setPending]=useState<File|null>(null),[qualityWarning,setQualityWarning]=useState(''),[compared,setCompared]=useState(false),[disagree,setDisagree]=useState(false);
 const [zoom,setZoom]=useState<{image:string;label:string}|null>(null);
 const firstMatches=useRef<VisualMatch[]|null>(null),secondPhoto=useRef(false);
 const cachedCatalog=useRef<ManualCatalogProduct[]|null>(null),catalogAttempted=useRef(false);
 const alive=useRef(true);
 function prepare(file?:File){
  if(!file||busy)return;
  if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>12*1024*1024){setError('Elige una foto JPG, PNG o WEBP de hasta 12 MB.');return;}
  setError('');setPending(file);
 }
 function chooseSecond(){if(!results)return;firstMatches.current??=results;secondPhoto.current=true;upload.current?.click();}

 useEffect(()=>{alive.current=true;dialog.current?.showModal();return()=>{alive.current=false;worker.current?.terminate();};},[]);
 useEffect(()=>()=>{if(preview)URL.revokeObjectURL(preview);},[preview]);
 async function search(file?:File,selectedArea:PhotoArea='all'){
  if(!file||busy)return;
  setError('');setResults(null);setSkipped(0);
  if(!secondPhoto.current){firstMatches.current=null;setCompared(false);setDisagree(false);}
  if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>12*1024*1024){setError('Elige una foto JPG, PNG o WEBP de hasta 12 MB.');return;}
  originalFile.current=file;setArea(selectedArea);setBusy(true);setStatus('Preparando la foto…');
  try{
   const bitmap=await createImageBitmap(file);
   if(bitmap.width*bitmap.height>40_000_000){bitmap.close();throw new Error('La imagen es muy grande. Usa una foto de menor resolución.');}
   const box=photoAreaBox(selectedArea),sx=box[0]*bitmap.width,sy=box[1]*bitmap.height;
   const sw=(box[2]-box[0])*bitmap.width,sh=(box[3]-box[1])*bitmap.height,scale=Math.min(1,960/Math.max(sw,sh));
   const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(sw*scale));canvas.height=Math.max(1,Math.round(sh*scale));
   const context=canvas.getContext('2d');if(!context){bitmap.close();throw new Error('No se pudo abrir la imagen.');}
   context.fillStyle='#fff';context.fillRect(0,0,canvas.width,canvas.height);
   context.drawImage(bitmap,sx,sy,sw,sh,0,0,canvas.width,canvas.height);bitmap.close();
   const image=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(value=>value?resolve(value):reject(new Error('No se pudo preparar la foto.')),'image/png'));
   if(!alive.current)return;setPreview(URL.createObjectURL(image));
   let products:ManualCatalogProduct[]=cachedCatalog.current||[...manualOrderCatalog];
   if(!catalogAttempted.current){
    catalogAttempted.current=true;
    try{
     const response=await fetch('/api/catalog',{cache:'no-store',signal:AbortSignal.timeout(20000)});
     if(!response.ok)throw new Error('Catálogo no disponible');
     const data=await response.json();if(!Array.isArray(data.products))throw new Error('Catálogo inválido');
     products=[...products,...data.products];
    }catch{if(alive.current)setCatalogWarning('No se pudieron cargar los modelos nuevos. Se usará el catálogo base durante esta búsqueda.');}
    cachedCatalog.current=products;
   }
   if(!alive.current)return;setCatalog(products);
   if(!worker.current){
    worker.current=new Worker(new URL('../../lib/visual-search/worker.ts',import.meta.url));
    worker.current.onmessage=event=>{if(!alive.current)return;const message=event.data;
     if(message.type==='progress')setStatus(message.message);
     if(message.type==='results'){
      const matches=message.matches as VisualMatch[];
      if(secondPhoto.current&&firstMatches.current){setResults(combinePhotoMatches(firstMatches.current,matches));setCompared(true);setDisagree(firstMatches.current[0]?.productId!==matches[0]?.productId);}
      else setResults(matches);setSkipped(message.skipped);setBusy(false);setStatus('');}
     if(message.type==='error'){setError('No se pudo completar la búsqueda. Comprueba tu conexión y vuelve a intentarlo.');setBusy(false);setStatus('');}
    };
    worker.current.onerror=()=>{if(!alive.current)return;setError('El buscador no pudo iniciarse. Actualiza la página o prueba con Chrome.');setBusy(false);worker.current?.terminate();worker.current=null;};
   }
   worker.current.postMessage({file:image,variants:products.flatMap(product=>product.colors.map(color=>({productId:product.id,color:color.name,image:color.image||product.image})))});
  }catch(cause){if(alive.current){setError(cause instanceof Error?cause.message:'No se pudo abrir la foto.');setBusy(false);setStatus('');}}
 }
 return <dialog className="photoSearchDialog" ref={dialog} onCancel={event=>{if(event.target===event.currentTarget)onClose();}} onClick={event=>{if(event.target===event.currentTarget)onClose();}} aria-labelledby="photoSearchTitle" onPaste={event=>{if(busy)return;const file=[...event.clipboardData.files].find(file=>file.type.startsWith('image/'));if(file){event.preventDefault();secondPhoto.current=false;prepare(file);}}}>
  <div className="photoSearchBody"><header><div><small>CATÁLOGO RAHY</small><h2 id="photoSearchTitle">Busca tu calzado por foto</h2></div><button type="button" onClick={onClose} aria-label="Cerrar búsqueda por foto">×</button></header>
  <p>Sube una foto donde se vea un solo calzado. Te mostraremos modelos similares para que confirmes el correcto.</p>
  <input ref={upload} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={event=>{prepare(event.target.files?.[0]);event.target.value='';}}/>
  <input ref={camera} type="file" accept="image/*" capture="environment" hidden onChange={event=>{prepare(event.target.files?.[0]);event.target.value='';}}/>
  <div className="photoSearchActions"><button type="button" disabled={busy} onClick={()=>{secondPhoto.current=false;upload.current?.click();}}>Subir foto</button><button type="button" disabled={busy} onClick={()=>{secondPhoto.current=false;camera.current?.click();}}>Tomar foto</button><small>También puedes pegar una imagen aquí.</small></div>
  <small className="photoSearchPrivacy">Tu foto se analiza en este dispositivo y no se guarda en RAHY.</small>
  {pending&&<PhotoCrop key={pending.name+pending.lastModified} file={pending} onCancel={()=>setPending(null)} onUse={(file,warning)=>{setPending(null);setQualityWarning(warning);void search(file);}}/>}
  {qualityWarning&&<p role="status" className="photoSearchStatus">{qualityWarning}</p>}
  {preview&&!pending&&<><img className="photoSearchPreview" src={preview} alt="Zona de la foto que estás buscando"/><label className="photoSearchArea">Enfocar la búsqueda<select value={area} disabled={busy} onChange={event=>void search(originalFile.current,event.target.value as PhotoArea)}><option value="all">Toda la foto</option><option value="top">Calzado de arriba</option><option value="bottom">Calzado de abajo</option><option value="left">Calzado de la izquierda</option><option value="right">Calzado de la derecha</option><option value="center">Calzado del centro</option></select></label></>}
  {catalogWarning&&<p role="status" className="photoSearchCatalogWarning">{catalogWarning}</p>}
  {busy&&<p role="status" className="photoSearchStatus">{status}</p>}{error&&<p role="alert" className="photoSearchError">{error}</p>}
  {results&&!pending&&<><h3>Coincidencias de mayor a menor</h3><p>Comparamos la estructura y la apariencia del calzado. El porcentaje mide similitud, no certeza: confirma la suela, los paneles laterales y el color.</p>{results.length>0&&results[0].score<.6&&<p className="photoSearchStatus">La coincidencia visual es baja. Enfoca un solo calzado y confirma sus características antes de elegir.</p>}{results.length>1&&similarityPercent(results[0].score)-similarityPercent(results[1].score)<3&&<p className="photoSearchStatus">Los primeros modelos tienen una similitud cercana. Compara los detalles o enfoca el calzado.</p>}{skipped>0&&<p role="status">No se pudieron comparar {skipped} fotos nuevas. Puedes volver a intentar.</p>}
  {compared&&<p role="status">Resultados combinados de dos fotos del mismo calzado.</p>}{disagree&&<p className="photoSearchStatus">Las fotos favorecen modelos diferentes. Comprueba que muestran el mismo calzado y compara sus detalles.</p>}
  {(compared||results[0]?.score<.65||(results.length>1&&results[0].score-results[1].score<.03))&&<div className="photoSearchActions"><p>Una segunda foto de costado, con buena luz y sin otros zapatos, puede ayudar.</p><button type="button" disabled={busy} onClick={chooseSecond}>{compared?'Cambiar segunda foto':'Añadir segunda foto'}</button></div>}
  <div className="photoSearchResults">{results.slice(0,3).map((match,index)=>{const product=catalog.find(product=>product.id===match.productId);if(!product)return null;return <article key={product.id}><span className="photoSearchScore">{similarityPercent(match.score).toFixed(1)}% de similitud</span>{index===0&&<small className="photoSearchBest">Mayor coincidencia visual</small>}<button type="button" className="photoSearchEnlarge" onClick={()=>setZoom({image:catalogDisplayImage(match.image),label:`${product.code} · ${product.model} · ${match.color}`})} aria-label={`Ampliar foto de ${product.model}`}><img src={catalogDisplayImage(match.image)} alt={`${product.model} ${match.color}`}/><small>Ampliar foto</small></button><b>{product.code} · {product.model}</b><span>{product.category === "Originales CAT" ? "CAT Original" : product.gender} · {match.color}</span><strong>S/ {product.price.toFixed(2)}</strong><button type="button" onClick={()=>{if(request.onSelect)request.onSelect({product,color:match.color,image:match.image});else window.location.assign(`/?producto=${product.id}&foto=${encodeURIComponent(match.image)}`);onClose();}}>{request.onSelect?'Elegir este calzado':'Ver en catálogo'}</button></article>;})}</div>{results.length===0&&<p>No hay coincidencias disponibles. Intenta con una foto más clara.</p>}</>}
  {zoom&&<PhotoZoom {...zoom} onClose={()=>setZoom(null)}/>}
  </div>
 </dialog>;
}
