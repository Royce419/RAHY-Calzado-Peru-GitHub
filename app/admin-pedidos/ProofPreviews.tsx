"use client";
import {useEffect,useRef} from "react";
function Preview({file}:{file:File}){
  const image=useRef<HTMLImageElement>(null);
  useEffect(()=>{const url=URL.createObjectURL(file);if(image.current)image.current.src=url;return()=>URL.revokeObjectURL(url);},[file]);
  // Local blob previews cannot use the server image optimizer.
  // eslint-disable-next-line @next/next/no-img-element
  return <img ref={image} alt={`Comprobante: ${file.name}`}/>;
}
export default function ProofPreviews({files,remove,disabled}:{files:File[];remove:(index:number)=>void;disabled:boolean}){
  return <div className="proofPreviews">{files.map((file,index)=><article key={index}><Preview file={file}/><span>{index+1}. {file.name}</span><button type="button" disabled={disabled} onClick={()=>remove(index)} aria-label={`Quitar captura ${index+1}`}>QUITAR</button></article>)}</div>;
}
