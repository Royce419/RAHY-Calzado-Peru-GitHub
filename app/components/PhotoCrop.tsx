'use client';
import {useEffect,useRef,useState,type PointerEvent} from 'react';
import {edgeVariance} from '../../lib/visual-search/photo-quality';
type Box=[number,number,number,number];
export default function PhotoCrop({file,onUse,onCancel}:{file:File;onUse:(file:File,warning:string)=>void;onCancel:()=>void}){
 const image=useRef<HTMLImageElement>(null);
 const [box,setBox]=useState<Box>([0,0,1,1]),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const start=useRef<[number,number]|null>(null);
 useEffect(()=>{const next=URL.createObjectURL(file);if(image.current)image.current.src=next;return()=>URL.revokeObjectURL(next);},[file]);
 function point(event:PointerEvent<HTMLDivElement>):[number,number]{const rect=event.currentTarget.getBoundingClientRect();return [Math.max(0,Math.min(1,(event.clientX-rect.left)/rect.width)),Math.max(0,Math.min(1,(event.clientY-rect.top)/rect.height))];}
 function move(event:PointerEvent<HTMLDivElement>){if(!start.current)return;const p=point(event),s=start.current;setBox([Math.min(s[0],p[0]),Math.min(s[1],p[1]),Math.max(s[0],p[0]),Math.max(s[1],p[1])]);}
 async function submitCrop(){
  setBusy(true);setError('');
  try{
   if(box[2]-box[0]<.05||box[3]-box[1]<.05)throw new Error('Selecciona un recuadro más grande que incluya todo el calzado.');
   const bitmap=await createImageBitmap(file);
   if(bitmap.width*bitmap.height>40_000_000){bitmap.close();throw new Error('Usa una imagen de menor resolución.');}
   const w=(box[2]-box[0])*bitmap.width,h=(box[3]-box[1])*bitmap.height,scale=Math.min(1,960/Math.max(w,h));
   const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(w*scale));canvas.height=Math.max(1,Math.round(h*scale));
   const context=canvas.getContext('2d');if(!context){bitmap.close();throw new Error('No se pudo preparar la foto.');}
   context.fillStyle='#fff';context.fillRect(0,0,canvas.width,canvas.height);context.drawImage(bitmap,box[0]*bitmap.width,box[1]*bitmap.height,w,h,0,0,canvas.width,canvas.height);bitmap.close();
   const quality=document.createElement('canvas');const qscale=Math.min(1,256/Math.max(canvas.width,canvas.height));quality.width=Math.max(1,Math.round(canvas.width*qscale));quality.height=Math.max(1,Math.round(canvas.height*qscale));
   const q=quality.getContext('2d')!;q.drawImage(canvas,0,0,quality.width,quality.height);
   const weak=Math.min(w,h)<100||edgeVariance(q.getImageData(0,0,quality.width,quality.height).data,quality.width,quality.height)<25;
   const blob=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(new Error('No se pudo recortar.')),'image/png'));
   onUse(new File([blob],'calzado.png',{type:'image/png'}),weak?'La foto parece borrosa o tiene pocos detalles. Prueba una toma de costado, más cerca y con buena luz.':'');
  }catch(cause){setError(cause instanceof Error?cause.message:'No se pudo abrir la foto.');}finally{setBusy(false);}
 }
 function boundary(index:number,value:number){setBox(current=>{const next=[...current] as Box;next[index]=value;return next;});}
 return <section className="photoCrop" aria-label="Seleccionar calzado"><h3>Selecciona solo el calzado</h3><p>Arrastra un recuadro alrededor del zapato, incluyendo la puntera y la suela. Deja fuera a la persona, los textos y los zapatos del fondo.</p>
 <div className="photoCropImage" onPointerDown={event=>{event.currentTarget.setPointerCapture(event.pointerId);start.current=point(event);}} onPointerMove={move} onPointerUp={event=>{move(event);start.current=null;}} onPointerCancel={()=>{start.current=null;}}>
 <img ref={image} alt="Foto para seleccionar el calzado" draggable={false}/>
 <span style={{left:`${box[0]*100}%`,top:`${box[1]*100}%`,width:`${Math.max(0,box[2]-box[0])*100}%`,height:`${Math.max(0,box[3]-box[1])*100}%`}}/>
 </div>
 <details><summary>Ajustar recuadro con controles</summary>{['Borde izquierdo','Borde superior','Borde derecho','Borde inferior'].map((label,i)=><label key={label}>{label}<input type="range" min="0" max="100" value={Math.round(box[i]*100)} onChange={event=>boundary(i,Number(event.target.value)/100)}/></label>)}</details>
 {error&&<p role="alert">{error}</p>}<div className="photoSearchActions"><button type="button" disabled={busy} onClick={()=>void submitCrop()}>{busy?'Preparando…':'Buscar con este recorte'}</button><button type="button" disabled={busy} onClick={()=>setBox([0,0,1,1])}>Usar toda la foto</button><button type="button" disabled={busy} onClick={onCancel}>Cancelar</button></div></section>;
}
