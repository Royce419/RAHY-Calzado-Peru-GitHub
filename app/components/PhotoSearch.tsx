'use client';
import {useEffect,useRef,useState} from 'react';
import dynamic from 'next/dynamic';
import type {PhotoSearchRequest} from './PhotoSearchButton';
const Dialog=dynamic(()=>import('./PhotoSearchDialog'),{ssr:false});
export default function PhotoSearch(){
 const [request,setRequest]=useState<PhotoSearchRequest|null>(null);
 const previous=useRef<HTMLElement|null>(null);
 useEffect(()=>{const open=(event:Event)=>{previous.current=document.activeElement as HTMLElement;setRequest((event as CustomEvent<PhotoSearchRequest>).detail||{});};window.addEventListener('rahy:photo-search',open);return()=>window.removeEventListener('rahy:photo-search',open);},[]);
 function close(){setRequest(null);previous.current?.focus();}
 return request?<Dialog request={request} onClose={close}/>:null;
}
