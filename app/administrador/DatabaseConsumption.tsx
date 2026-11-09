'use client';
import {useCallback,useEffect,useState} from 'react';
import {createLatestRequestGroup} from '../../lib/latest-request';
import type {ConsumptionReport} from '../../lib/neon-consumption';
import styles from './database-consumption.module.css';
const usd=(amount:number)=>new Intl.NumberFormat('es-PE',{style:'currency',currency:'USD'}).format(amount);
const billing='https://console.neon.tech/app/org-lingering-shape-72335716/billing';
export default function DatabaseConsumption(){
 const [report,setReport]=useState<ConsumptionReport|null>(null),[configured,setConfigured]=useState<boolean|null>(null),[busy,setBusy]=useState(true),[error,setError]=useState('');
 const [requests]=useState(()=>createLatestRequestGroup(15000));
 const refresh=useCallback(()=>{
  const request=requests.start();
  return fetch('/api/owner/consumption',{cache:'no-store',signal:request.signal}).then(async response=>{
   const data=await response.json();if(!response.ok)throw new Error(data.error||'No se pudo consultar el consumo.');
   if(!request.isCurrent())return;setConfigured(data.configured);setReport(data.report||null);
  }).catch(cause=>{if(request.isCurrent())setError(cause instanceof Error?cause.message:'No se pudo consultar el consumo.');})
  .finally(()=>{if(request.isCurrent())setBusy(false);});
 },[requests]);
 useEffect(()=>{void refresh();return()=>requests.cancel();},[refresh,requests]);
 const peak=Math.max(report?.source==='monitoring'?5:.01,...(report?.days.map(day=>day.estimatedUsd)||[]));
 return <section className={`ownerSection ${styles.panel}`} id="consumo-neon" aria-labelledby="consumption-title">
  <div className="ownerSectionHeading"><div><p>GASTOS DE LA TIENDA</p><h2 id="consumption-title">Consumo de la base de datos</h2></div><button type="button" disabled={busy} onClick={()=>{setBusy(true);setError('');void refresh();}}>{busy?'Consultando…':'Actualizar consumo'}</button></div>
  <p>Presupuesto mensual de referencia: <b>US$5</b>. Los avisos por correo están configurados en Neon. La alerta no detiene el consumo.</p>
  {error&&<p role="alert" className={styles.alert}>{error} {report&&'Se conserva la última consulta; puede estar desactualizada.'}</p>}
  {configured===null&&!error&&<p role="status">Consultando consumo…</p>}
  {configured===false&&<div className={styles.notice}><b>Conexión de consumo pendiente</b><p>La gráfica aparecerá cuando se conecte la consulta de consumo de Neon. Mientras tanto, consulta el importe actualizado en Neon.</p></div>}
  {report&&!report.hasData&&<p role="status">Neon todavía no ha devuelto registros para este mes. Esto no significa que el consumo sea cero.</p>}
  {report?.hasData&&<>
   <div className={styles.metrics}><div><span>Estimado del mes · {report.month}</span><strong>{usd(report.estimatedUsd)}</strong><small>{report.source==='monitoring'?'Solo cómputo · métricas aproximadas':'Cómputo, almacenamiento e historial'}</small></div><div><span>Disponible según estimación</span><strong>{usd(report.remainingUsd)}</strong><small>Del presupuesto de {usd(report.budgetUsd)}</small></div><div><span>Uso del presupuesto</span><strong>{report.percent.toFixed(0)}%</strong><small>El gasto puede superar US$5</small></div></div>
   <progress aria-label="Presupuesto mensual estimado utilizado" max={100} value={Math.min(100,report.percent)} className={styles.progress}/>
   {report.level!=='normal'&&<p role="alert" className={styles.alert}>{report.level==='over'?'La estimación alcanzó o superó US$5.':'La estimación alcanzó US$4: te estás acercando al presupuesto.'} Revisa el gasto confirmado en Neon.</p>}
   {report.source==='monitoring'&&<p className={styles.notice}>Esta gráfica muestra el cómputo acumulado del mes. El historial diario no está disponible con esta conexión. Almacenamiento y otros cargos no están incluidos; el total de la factura puede ser mayor.</p>}
   <figure className={styles.figure}><figcaption>{report.source==='monitoring'?'Cómputo acumulado del mes · USD':'Gasto estimado por día · USD · días en UTC'}</figcaption><div className={styles.chart} role="img" aria-label={`${report.source==='monitoring'?'Cómputo mensual':'Gasto diario'} estimado de ${report.month}. Importes disponibles en la tabla de detalle.`}>
    {report.days.map(day=><div key={day.date} className={styles.column}><span className={styles.bar} style={{height:`${Math.max(2,day.estimatedUsd/peak*100)}%`}} title={`${report.source==='monitoring'?report.month:day.date}: ${usd(day.estimatedUsd)}`}/><small>{report.source==='monitoring'?'Mes':day.date.slice(8)}</small></div>)}
   </div></figure>
   <details><summary>{report.source==='monitoring'?'Ver cómputo del mes':'Ver importes y consumo por día'}</summary><div className="ownerTable" tabIndex={0} role="region" aria-label="Detalle diario del consumo"><table><thead><tr><th>{report.source==='monitoring'?'Mes':'Día (UTC)'}</th><th>Cómputo (CU-h)</th><th>Cómputo USD</th><th>Almacenamiento USD</th><th>Historial USD</th><th>Acumulado USD</th></tr></thead><tbody>{report.days.map(day=><tr key={day.date}><td>{report.source==='monitoring'?report.month:day.date}</td><td>{day.computeHours.toFixed(3)}</td><td>{usd(day.computeUsd)}</td><td>{report.source==='monitoring'?'No incluido':usd(day.storageUsd)}</td><td>{report.source==='monitoring'?'No incluido':usd(day.historyUsd)}</td><td>{usd(day.cumulativeUsd)}</td></tr>)}</tbody></table></div></details>
   <p className={styles.note}>Estimación orientativa, no factura: {report.source==='monitoring'?'solo cómputo a US$':'cómputo a US$'}{report.computeRate.toFixed(6)}/CU-h{report.source==='billing'?', almacenamiento a US$0.35/GB-mes e historial a US$0.20/GB-mes.':'. Las métricas de monitoreo pueden diferir de las usadas para facturar.'} No incluye impuestos, descuentos ni cargos por red, ramas adicionales, funciones u otros proveedores. {report.otherUsage&&'Neon también registra uso en otras categorías; el gasto total puede ser mayor.'}</p>
   <small>Consultado: {new Date(report.updatedAt).toLocaleString('es-PE',{timeZone:'America/Lima'})} · Hora de Perú. Fecha del proveedor: {report.through?new Date(report.through).toLocaleString('es-PE',{timeZone:'America/Lima'}):'sin fecha'}. Puede haber retraso del proveedor.</small>
  </>}
  <p><a href={billing} target="_blank" rel="noopener noreferrer">Ver facturación y alertas en Neon ↗</a></p>
  <small>Consulta al abrir el panel o al pulsar Actualizar; los datos se reutilizan durante 15 minutos cuando están disponibles. No hay consultas automáticas periódicas para esta gráfica.</small>
 </section>;
}
