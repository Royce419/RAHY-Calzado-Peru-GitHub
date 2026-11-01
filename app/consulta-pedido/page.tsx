import type { Metadata } from 'next';
import GuestOrder from './GuestOrder';
export const metadata:Metadata={title:'Consultar mi pedido sin cuenta',robots:{index:false,follow:false}};
export default function Page(){return <GuestOrder/>;}
