"use client";
import {useRef, useState} from "react";
import {readProofImage} from "./proof-image";

export function useProofImages() {
  const [files,setFiles]=useState<File[]>([]);
  const [loading,setLoading]=useState(false);
  const [error,setError]=useState("");
  const current=useRef<File[]>([]), generation=useRef(0), pending=useRef(0);
  const queue=useRef(Promise.resolve());
  function reset(){generation.current++;pending.current=0;current.current=[];setFiles([]);setLoading(false);setError("");}
  function remove(index:number){current.current=current.current.filter((_,i)=>i!==index);setFiles(current.current);}
  function add(sources:Array<File|string>){
    const version=generation.current;
    pending.current++;setLoading(true);setError("");
    queue.current=queue.current.then(async()=>{
      if(version!==generation.current)return;
      try{
        if(!sources.length)throw new Error("Arrastra imágenes o usa Copiar imagen y pégalas aquí.");
        if(current.current.length+sources.length>10)throw new Error("Puedes adjuntar hasta 10 capturas por pago.");
        const added=await Promise.all(sources.map(readProofImage));
        if(version===generation.current){current.current=[...current.current,...added];setFiles(current.current);}
      }catch(cause){if(version===generation.current)setError(cause instanceof Error?cause.message:"No se pudieron cargar las imágenes.");}
      finally{if(version===generation.current){pending.current--;setLoading(pending.current>0);}}
    });
    return queue.current;
  }
  return {files,loading,error,setError,add,remove,reset};
}
