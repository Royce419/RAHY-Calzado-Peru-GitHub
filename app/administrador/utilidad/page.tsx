import {headers} from 'next/headers';
import {redirect} from 'next/navigation';
import {ownerRequest} from '../../../lib/owner-request';
import {listOrders} from '../../../db';
import {businessOrder,listBusinessData} from '../../../db/business';
import ProfitLedger from './ProfitLedger';
export const dynamic='force-dynamic';
export const metadata={title:'Utilidad por pedido | RAHY',robots:{index:false,follow:false}};
export default async function ProfitPage(){
 if(!await ownerRequest(new Request('http://localhost/administrador/utilidad',{headers:await headers()})))redirect('/admin-login');
 const [orders,data]=await Promise.all([listOrders(),listBusinessData()]);
 return <ProfitLedger orders={orders.filter(row=>row.status!=='Anulado'&&!row.cancelled_at).map(businessOrder)} initialFinances={data.finances} cases={data.cases}/>;
}
