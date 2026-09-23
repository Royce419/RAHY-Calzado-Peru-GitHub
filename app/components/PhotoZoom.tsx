'use client';
import {useEffect,useRef} from 'react';
export default function PhotoZoom({image,label,onClose}:{image:string;label:string;onClose:()=>void}){
 const ref=useRef<HTMLDialogElement>(null);useEffect(()=>{ref.current?.showModal();},[]);
 return <dialog ref={ref} className="photoZoom" aria-label={label} onCancel={event=>{event.preventDefault();event.stopPropagation();onClose();}} onClick={event=>{if(event.target===event.currentTarget)onClose();}}><button type="button" onClick={onClose} autoFocus aria-label="Cerrar foto ampliada">Cerrar ×</button><img src={image} alt={label}/><p>{label}</p></dialog>;
}
