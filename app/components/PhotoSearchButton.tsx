'use client';
import type {ManualCatalogProduct} from '../../lib/manual-order-catalog';
export type PhotoSelection={product:ManualCatalogProduct;color:string;image:string};
export type PhotoSearchRequest={onSelect?:(selection:PhotoSelection)=>void};
export default function PhotoSearchButton({onSelect,label='Buscar calzado por foto'}:{onSelect?:(selection:PhotoSelection)=>void;label?:string}){
 return <button type="button" className="photoSearchButton" aria-label={label} title={label} onClick={()=>window.dispatchEvent(new CustomEvent<PhotoSearchRequest>('rahy:photo-search',{detail:{onSelect}}))}><svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M8 5l2-2h4l2 2h4v15H4V5z"/><circle cx="12" cy="12" r="4"/></svg><span className="photoSearchButtonLabel">{label}</span></button>;
}
