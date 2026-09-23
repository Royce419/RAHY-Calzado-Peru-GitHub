'use client';
import {useEffect,useRef,useState} from 'react';
import {manualOrderCatalog,type ManualCatalogProduct} from '../../lib/manual-order-catalog';
import type {VisualMatch} from '../../lib/visual-search/core';
import type {PhotoSearchRequest} from './PhotoSearchButton';

export default function PhotoSearchDialog({request,onClose}:{request:PhotoSearchRequest;onClose:()=>void}){
 const dialog=useRef<HTMLDialogElement>(null),worker=useRef<Worker|null>(null),upload=useRef<HTMLInputElement>(null),camera=useRef<HTMLInputElement>(null);
 const [preview,setPreview]=useState(''),[busy,setBusy]=useState(false),[status,setStatus]=useState(''),[error,setError]=useState('');
 const [catalog,setCatalog]=useState<ManualCatalogProduct[]>(manualOrderCatalog),[results,setResults]=useState<VisualMatch[]|null>(null),[skipped,setSkipped]=useState(0);
 const alive=useRef(true);
 useEffect(()=>{alive.current=true;dialog.current?.showModal();return()=>{alive.current=false;worker.current?.terminate();};},[]);
 useEffect(()=>()=>{if(preview)URL.revokeObjectURL(preview);},[preview]);
 async function search(file?:File){
  if(!file||busy)return;
  setError('');setResults(null);setSkipped(0);
  if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>12*1024*1024){setError('Elige una foto JPG, PNG o WEBP de hasta 12 MB.');return;}
  setBusy(true);setStatus('Preparando la foto…');setPreview(URL.createObjectURL(file));
  try{
   const bitmap=await createImageBitmap(file);
   if(bitmap.width*bitmap.height>40_000_000){bitmap.close();throw new Error('La imagen es muy grande. Usa una foto de menor resolución.');}
   const canvas=document.createElement('canvas');canvas.width=512;canvas.height=512;
   const context=canvas.getContext('2d');if(!context){bitmap.close();throw new Error('No se pudo abrir la imagen.');}
   context.fillStyle='#fff';context.fillRect(0,0,512,512);const scale=Math.min(512/bitmap.width,512/bitmap.height);
   context.drawImage(bitmap,(512-bitmap.width*scale)/2,(512-bitmap.height*scale)/2,bitmap.width*scale,bitmap.height*scale);bitmap.close();
   const image=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(value=>value?resolve(value):reject(new Error('No se pudo preparar la foto.')),'image/png'));
   const response=await fetch('/api/catalog',{cache:'no-store'});
   if(!response.ok)throw new Error('No se pudo actualizar el catálogo. Comprueba tu conexión y vuelve a intentarlo.');
   const data=await response.json();if(!Array.isArray(data.products))throw new Error('No se pudo leer el catálogo.');
   const products=[...manualOrderCatalog,...data.products] as ManualCatalogProduct[];
   if(!alive.current)return;setCatalog(products);
   if(!worker.current){
    worker.current=new Worker(new URL('../../lib/visual-search/worker.ts',import.meta.url));
    worker.current.onmessage=event=>{if(!alive.current)return;const message=event.data;
     if(message.type==='progress')setStatus(message.message);
     if(message.type==='results'){setResults(message.matches);setSkipped(message.skipped);setBusy(false);setStatus('');}
     if(message.type==='error'){setError('No se pudo completar la búsqueda. Comprueba tu conexión y vuelve a intentarlo.');setBusy(false);setStatus('');}
    };
    worker.current.onerror=()=>{if(!alive.current)return;setError('El buscador no pudo iniciarse. Actualiza la página o prueba con Chrome.');setBusy(false);worker.current?.terminate();worker.current=null;};
   }
   worker.current.postMessage({file:image,variants:products.flatMap(product=>product.colors.map(color=>({productId:product.id,color:color.name,image:color.image||product.image})))});
  }catch(cause){if(alive.current){setError(cause instanceof Error?cause.message:'No se pudo abrir la foto.');setBusy(false);setStatus('');}}
 }
 return <dialog className="photoSearchDialog" ref={dialog} onCancel={onClose} onClick={event=>{if(event.target===event.currentTarget)onClose();}} aria-labelledby="photoSearchTitle" onPaste={event=>{const file=[...event.clipboardData.files].find(file=>file.type.startsWith('image/'));if(file){event.preventDefault();void search(file);}}}>
  <div className="photoSearchBody"><header><div><small>CATÁLOGO RAHY</small><h2 id="photoSearchTitle">Busca tu calzado por foto</h2></div><button type="button" onClick={onClose} aria-label="Cerrar búsqueda por foto">×</button></header>
  <p>Sube una foto donde se vea un solo calzado. Te mostraremos modelos similares para que confirmes el correcto.</p>
  <input ref={upload} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={event=>{void search(event.target.files?.[0]);event.target.value='';}}/>
  <input ref={camera} type="file" accept="image/*" capture="environment" hidden onChange={event=>{void search(event.target.files?.[0]);event.target.value='';}}/>
  <div className="photoSearchActions"><button type="button" disabled={busy} onClick={()=>upload.current?.click()}>Subir foto</button><button type="button" disabled={busy} onClick={()=>camera.current?.click()}>Tomar foto</button><small>También puedes pegar una imagen aquí.</small></div>
  <small className="photoSearchPrivacy">Tu foto se analiza en este dispositivo y no se guarda en RAHY.</small>
  {preview&&<img className="photoSearchPreview" src={preview} alt="Foto que estás buscando"/>}
  {busy&&<p role="status" className="photoSearchStatus">{status}</p>}{error&&<p role="alert" className="photoSearchError">{error}</p>}
  {results&&<><h3>Posibles coincidencias</h3><p>Compara la forma, la suela y los detalles. La similitud no garantiza que sea el mismo modelo.</p>{skipped>0&&<p role="status">No se pudieron comparar {skipped} fotos nuevas. Puedes volver a intentar.</p>}
  <div className="photoSearchResults">{results.map(match=>{const product=catalog.find(product=>product.id===match.productId);if(!product)return null;return <button type="button" key={product.id} onClick={()=>{if(request.onSelect)request.onSelect({product,color:match.color,image:match.image});else window.location.assign(`/?producto=${product.id}`);onClose();}}><img src={match.image} alt={`${product.model} ${match.color}`}/><b>{product.code} · {product.model}</b><span>{product.gender} · {match.color}</span><strong>S/ {product.price.toFixed(2)}</strong><small>{request.onSelect?'Elegir este calzado':'Ver en catálogo'}</small></button>;})}</div>{results.length===0&&<p>No hay coincidencias disponibles. Intenta con una foto más clara.</p>}</>}
  </div>
 </dialog>;
}
