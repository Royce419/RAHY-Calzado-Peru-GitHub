import type { Metadata } from 'next';
import QuickPurchase from './QuickPurchase';
export const metadata: Metadata = {
  title:'Compra rápida', description:'Elige tu calzado RAHY por nombre o código y registra tu pedido con envío por Shalom.',
  alternates:{canonical:'/compra-rapida'},
};
export default function Page(){return <QuickPurchase/>;}
