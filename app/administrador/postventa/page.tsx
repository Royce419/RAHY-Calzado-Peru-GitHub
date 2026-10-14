import {headers} from 'next/headers';
import {redirect} from 'next/navigation';
import {ownerRequest} from '../../../lib/owner-request';
import {listOrders} from '../../../db';
import {businessOrder,listBusinessData} from '../../../db/business';
import PostSales from './PostSales';
export const dynamic='force-dynamic';
export const metadata={title:'Cambios y devoluciones | RAHY',robots:{index:false,follow:false}};
export default async function PostSalesPage({searchParams}:{searchParams:Promise<{pedido?:string}>}){
 if(!await ownerRequest(new Request('http://localhost/administrador/postventa',{headers:await headers()})))redirect('/admin-login');
 const [orders,data,params]=await Promise.all([listOrders(),listBusinessData(),searchParams]);
 return <PostSales orders={orders.filter(row=>row.status!=='Anulado'&&!row.cancelled_at).map(businessOrder)} initialCases={data.cases} initialOrder={params.pedido||''}/>;
}
