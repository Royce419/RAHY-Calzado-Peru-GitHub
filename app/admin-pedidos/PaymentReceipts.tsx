import type {PaymentEvent} from "./AdminOrders";
export default function PaymentReceipts({orderId,payments}:{orderId:string;payments:PaymentEvent[]}){
  if(!payments.length)return null;
  return <section className="paymentEntryHistory paymentReceipts"><b>PAGOS Y CAPTURAS</b>{payments.map(payment=><div key={payment.id}><span>S/ {payment.amount.toFixed(2)} · {new Date(payment.at).toLocaleString("es-PE")}</span><nav aria-label={`Capturas del pago de S/ ${payment.amount.toFixed(2)}`}>{Array.from({length:payment.proofs?.length || (payment.proofKey?1:0)},(_,index)=><a key={index} href={`/api/admin/orders/proof?id=${encodeURIComponent(orderId)}&type=payment&paymentId=${encodeURIComponent(payment.id)}&index=${index}`} target="_blank" rel="noreferrer">VER CAPTURA {index+1}</a>)}</nav></div>)}</section>;
}
