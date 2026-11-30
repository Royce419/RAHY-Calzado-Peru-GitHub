"use client";
import {useCallback, useEffect, useMemo, useState} from "react";
import type {FormEvent} from "react";
import {createPortal} from "react-dom";

type PayrollRow = {
  workerId: number; workerName: string; email: string; daysWorked: number; notWorkedDays: number; completedDays: number; incompleteDays: number;
  totalEffectiveSeconds: number; totalBreakSeconds: number; totalDeficitSeconds: number; totalExtraSeconds: number;
  customSchedule: boolean; weeklyScheduledMinutes: number; scheduleLabel: string; expectedWorkDays: number;
  periodFrom: string; periodTo: string; payCycleStartDay: number; payCycleLabel: string;
  monthlySalaryCents: number; paymentCents: number; rahyActorRef: string; deductionDays: number; deductionMinutes: number;
  workdayMinutes: number; deductionCents: number; netPaymentCents: number; deductionSaved: boolean; deductionNote: string;
};
type PayrollDay = {workerId: number; workerName: string; workDate: string; startedAt: string | null; endedAt: string | null; effectiveSeconds: number; breakSeconds: number; scheduledMinutes: number; deficitSeconds: number; extraSeconds: number; status: string; statusLabel: string; manual: boolean; note: string; updatedAt: string | null};
type PayrollActivity = {workerId: number; workerName: string; at: string; category: string; action: string; reference: string};
type PayrollData = {from: string; to: string; generatedAt: string; rows: PayrollRow[]; days: PayrollDay[]; activities: PayrollActivity[]; expectedWorkDays: number; totalPaymentCents: number; totalDeductionCents: number; totalNetCents: number};
type AttendanceDraft = {day: PayrollDay; startTime: string; endTime: string; breakMinutes: string; note: string};
type Member = {id: string; name: string; email: string; active: boolean};
type DeductionDraft = {days: string; hours: string; minutes: string; workdayHours: string; note: string};
const money = new Intl.NumberFormat("es-PE", {style: "currency", currency: "PEN"});
function exact(seconds: number) { const hours=Math.floor(seconds/3600),minutes=Math.floor(seconds%3600/60),secs=seconds%60;return `${String(hours).padStart(2,"0")}:${String(minutes).padStart(2,"0")}:${String(secs).padStart(2,"0")}`; }
function clock(value: string | null) { return value ? new Date(value).toLocaleTimeString("es-PE",{timeZone:"America/Lima",hour:"2-digit",minute:"2-digit",second:"2-digit"}) : "—"; }
function shortDate(value: string) { return new Date(`${value}T12:00:00Z`).toLocaleDateString("es-PE",{day:"numeric",month:"short",timeZone:"UTC"}); }
function payPeriod(row: PayrollRow) { return `Pago el ${row.payCycleStartDay} · cubre del ${shortDate(row.periodFrom)} al ${shortDate(row.periodTo)}`; }
function dateLabel(value: string) { return new Date(`${value}T12:00:00Z`).toLocaleDateString("es-PE",{weekday:"short",day:"2-digit",month:"short",year:"numeric",timeZone:"UTC"}); }
function inputClock(value: string | null, fallback: string) { if(!value)return fallback;const parts=new Intl.DateTimeFormat("en-GB",{timeZone:"America/Lima",hour:"2-digit",minute:"2-digit",hour12:false}).formatToParts(new Date(value));return `${parts.find(part=>part.type==="hour")?.value||"00"}:${parts.find(part=>part.type==="minute")?.value||"00"}`; }

export default function Payroll({initialMonth, members}: {initialMonth: string; members: Member[]}) {
  const [month,setMonth]=useState(initialMonth),[data,setData]=useState<PayrollData|null>(null);
  const [salaries,setSalaries]=useState<Record<string,string>>({}),[actorRefs,setActorRefs]=useState<Record<string,string>>({}),[busy,setBusy]=useState(true),[saving,setSaving]=useState(""),[error,setError]=useState("");
  const [workerFilter,setWorkerFilter]=useState("all"),[dayFilter,setDayFilter]=useState("all");
  const [attendance,setAttendance]=useState<AttendanceDraft|null>(null),[savingAttendance,setSavingAttendance]=useState(false),[attendanceError,setAttendanceError]=useState("");
  const [deductionDrafts,setDeductionDrafts]=useState<Record<string,DeductionDraft>>({}),[savingDeduction,setSavingDeduction]=useState("");
  const linked=new Set(members.map(member=>member.email.toLowerCase()));
  const load=useCallback(async(selected:string,silent=false)=>{
    if(!silent)setBusy(true);setError("");
    try{
      const response=await fetch(`/api/owner/payroll?month=${encodeURIComponent(selected)}`,{cache:"no-store"});
      const result=await response.json() as PayrollData&{error?:string};
      if(!response.ok)throw new Error(result.error||"No se pudo cargar la planilla.");
      setData(result);setSalaries(Object.fromEntries(result.rows.map(row=>[String(row.workerId),(row.monthlySalaryCents/100).toFixed(2)])));setActorRefs(Object.fromEntries(result.rows.map(row=>[String(row.workerId),row.rahyActorRef||""])));
      if(!silent)setDeductionDrafts(Object.fromEntries(result.rows.map(row=>[String(row.workerId),{days:String(row.deductionDays),hours:String(Math.floor(row.deductionMinutes/60)),minutes:String(row.deductionMinutes%60),workdayHours:String(row.workdayMinutes/60),note:row.deductionNote||""}])));
    }catch(cause){if(!silent){setData(null);setError(cause instanceof Error?cause.message:"No se pudo cargar la planilla.");}}
    finally{if(!silent)setBusy(false);}
  },[]);
  useEffect(()=>{let active=true;queueMicrotask(()=>{if(active)void load(initialMonth);});return()=>{active=false;};},[initialMonth,load]);
  useEffect(()=>{const refresh=()=>{if(document.visibilityState==="visible")void load(month,true);};const timer=window.setInterval(refresh,30000);window.addEventListener("focus",refresh);document.addEventListener("visibilitychange",refresh);return()=>{window.clearInterval(timer);window.removeEventListener("focus",refresh);document.removeEventListener("visibilitychange",refresh);};},[load,month]);

  async function save(row:PayrollRow){
    const key=String(row.workerId),value=Number(salaries[key]);
    if(!Number.isFinite(value)||value<0||value>1000000||!/^\d{1,7}(\.\d{0,2})?$/.test(salaries[key]||"")){setError("El sueldo mensual debe ser un importe válido con hasta dos decimales.");return;}
    setSaving(key);setError("");
    try{
      const response=await fetch("/api/owner/payroll",{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({workerId:row.workerId,email:row.email,monthlySalaryCents:Math.round(value*100),rahyActorRef:actorRefs[key]||""})});
      const result=await response.json() as{error?:string};if(!response.ok)throw new Error(result.error||"No se pudo guardar el sueldo.");await load(month);
    }catch(cause){setError(cause instanceof Error?cause.message:"No se pudo guardar el sueldo.");}finally{setSaving("");}
  }

  function editAttendance(day:PayrollDay){
    setAttendance({day,startTime:inputClock(day.startedAt,"08:00"),endTime:inputClock(day.endedAt,"13:00"),breakMinutes:String(Math.round(day.breakSeconds/60)),note:day.note||"Asistió, pero olvidó registrar su jornada en TikTime."});
    setAttendanceError("");
  }
  async function saveAttendance(event:FormEvent<HTMLFormElement>){
    event.preventDefault();if(!attendance)return;
    const breakMinutes=Number(attendance.breakMinutes);
    if(!Number.isSafeInteger(breakMinutes)||breakMinutes<0||breakMinutes>1440){setAttendanceError("Indica los minutos de refrigerio con un número entero válido.");return;}
    setSavingAttendance(true);setAttendanceError("");
    try{
      const response=await fetch("/api/owner/payroll",{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify({workerId:attendance.day.workerId,workDate:attendance.day.workDate,startTime:attendance.startTime,endTime:attendance.endTime,breakMinutes,note:attendance.note})});
      const result=await response.json() as{error?:string};if(!response.ok)throw new Error(result.error||"No se pudo guardar la asistencia manual.");
      setAttendance(null);await load(month);
    }catch(cause){setAttendanceError(cause instanceof Error?cause.message:"No se pudo guardar la asistencia manual.");}finally{setSavingAttendance(false);}
  }
  async function saveDeduction(row:PayrollRow){
    const key=String(row.workerId),draft=deductionDrafts[key];if(!draft)return;
    const days=Number(draft.days),hours=Number(draft.hours),minutes=Number(draft.minutes),workdayHours=Number(draft.workdayHours);
    const absentMinutes=hours*60+minutes,workdayMinutes=Math.round(workdayHours*60);
    if(!Number.isSafeInteger(days)||days<0||days>31||!Number.isSafeInteger(hours)||hours<0||hours>744||!Number.isSafeInteger(minutes)||minutes<0||minutes>59||!Number.isFinite(workdayHours)||workdayHours<1||workdayHours>24||workdayMinutes!==workdayHours*60){setError("Revisa los días, horas, minutos y la jornada diaria del descuento.");return;}
    setSavingDeduction(key);setError("");
    try{
      const response=await fetch("/api/owner/payroll",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({workerId:row.workerId,month,absentDays:days,absentMinutes,workdayMinutes,note:draft.note})});
      const result=await response.json() as{error?:string};if(!response.ok)throw new Error(result.error||"No se pudo guardar el descuento.");await load(month);
    }catch(cause){setError(cause instanceof Error?cause.message:"No se pudo guardar el descuento.");}finally{setSavingDeduction("");}
  }

  const visibleDays=useMemo(()=>(data?.days||[]).filter(day=>(workerFilter==="all"||String(day.workerId)===workerFilter)&&(dayFilter==="all"||(dayFilter==="worked"&&day.status!=="SinRegistro")||(dayFilter==="missing"&&day.status==="SinRegistro")||(dayFilter==="manual"&&day.manual)||(dayFilter==="completed"&&day.status==="JornadaCompletada")||(dayFilter==="incomplete"&&day.status==="JornadaIncompleta"))),[data,workerFilter,dayFilter]);
  const visibleActivities=useMemo(()=>(data?.activities||[]).filter(activity=>workerFilter==="all"||String(activity.workerId)===workerFilter),[data,workerFilter]);
  const totalSeconds=data?.rows.reduce((sum,row)=>sum+row.totalEffectiveSeconds,0)??0;
  return <section className="ownerSection payrollSection" aria-labelledby="payroll-title">
    <div className="ownerSectionHeading"><div><p>TIKTIME + RAHY</p><h2 id="payroll-title">Asistencia y pago mensual</h2></div><label className="payrollMonth">Mes<input type="month" value={month} min="2020-01" max="2100-12" onChange={event=>{const selected=event.target.value;setMonth(selected);setWorkerFilter("all");setDayFilter("all");void load(selected);}}/></label></div>
    <p>RAHY consulta las jornadas de TikTime y conserva un sueldo fijo mensual. Las horas y ausencias sirven para control de asistencia; no cambian automáticamente el sueldo.</p><p className="payrollAutoSync">Actualización automática cada 30 segundos y al volver a esta ventana.</p>
    <p className="payrollDisclaimer">Horario general: lunes a sábado. Para Royce Kevin se aplica únicamente su horario individual; los días futuros nunca se cuentan como ausencia. El mes elegido es el mes de pago: Thalia Rodriguez cobra el día 20 (del 20 del mes anterior al 19) y Royce Kevin el día 27 (del 27 al 26); el resto del equipo, por el mes calendario.</p>
    <p className="payrollRoyceSchedule"><b>Royce Kevin · 30 horas semanales</b><span>Miércoles 10 h · jueves 5 h · viernes 5 h · sábado 5 h · domingo 5 h</span></p>
    {error&&<p className="teamAlert" role="alert">{error}</p>}{busy&&<p className="payrollLoading" role="status">Sincronizando con TikTime…</p>}
    {data&&<>
      <div className="payrollStats"><article><span>Horas efectivas exactas</span><strong>{exact(totalSeconds)}</strong></article><article><span>Sueldos fijos</span><strong>{money.format(data.totalPaymentCents/100)}</strong></article><article><span>Trabajadores</span><strong>{data.rows.length}</strong></article></div>
      <div className="payrollTableWrap"><table className="payrollTable payrollSummaryTable"><thead><tr><th>Trabajador</th><th>Horario</th><th>Trabajados</th><th>Sin registro</th><th>Horas exactas</th><th>Extra</th><th>Sueldo fijo mensual</th><th>Cuenta RAHY</th><th></th></tr></thead><tbody>{data.rows.map(row=><tr key={row.workerId}>
        <td><b>{row.workerName}</b><small>{row.email||"Sin correo en TikTime"}</small><em className={row.email&&linked.has(row.email)?"payrollLinked":"payrollUnlinked"}>{row.email&&linked.has(row.email)?"Vinculado a RAHY":"Solo en TikTime"}</em></td><td><b>{row.weeklyScheduledMinutes/60} h/semana</b><small>{row.scheduleLabel}</small>{row.customSchedule&&<em className="payrollCustomSchedule">Horario individual</em>}{row.payCycleStartDay!==1&&<em className="payrollCustomSchedule">{payPeriod(row)}</em>}</td>
        <td>{row.daysWorked}</td><td>{row.notWorkedDays}</td><td>{exact(row.totalEffectiveSeconds)}</td><td>{exact(row.totalExtraSeconds)}</td>
        <td><span className="payrollRate">S/ <input aria-label={`Sueldo mensual de ${row.workerName}`} type="number" min="0" max="1000000" step="0.01" disabled={saving===String(row.workerId)} value={salaries[String(row.workerId)]??"0.00"} onChange={event=>setSalaries(current=>({...current,[String(row.workerId)]:event.target.value}))}/></span></td>
        <td><select className="payrollActorSelect" aria-label={`Cuenta RAHY de ${row.workerName}`} disabled={saving===String(row.workerId)} value={actorRefs[String(row.workerId)]||""} onChange={event=>setActorRefs(current=>({...current,[String(row.workerId)]:event.target.value}))}><option value="">Sin vincular</option><option value="owner">Propietario RAHY</option>{members.map(member=><option key={member.id} value={`staff:${member.id}`}>{member.name}{member.active?"":" (desactivado)"}</option>)}</select></td>
        <td><button className="teamPrimary" type="button" disabled={saving===String(row.workerId)} onClick={()=>void save(row)}>{saving===String(row.workerId)?"Guardando…":"Guardar"}</button></td>
      </tr>)}</tbody></table></div>
      <div className="payrollDetailHeading"><div><p>DESCUENTO REFERENCIAL</p><h3>Inasistencias y tiempo faltante</h3></div><span>{money.format(data.totalDeductionCents/100)} por descontar · {money.format(data.totalNetCents/100)} neto</span></div>
      <p className="payrollActivityHelp">Fórmula: sueldo mensual ÷ 30 por cada día; el valor hora se calcula dividiendo el valor diario entre la jornada configurada. Revisa las ausencias justificadas antes de aplicar el descuento.</p>
      <div className="payrollTableWrap"><table className="payrollTable payrollDeductionTable"><thead><tr><th>Trabajador</th><th>Días</th><th>Horas</th><th>Minutos</th><th>Jornada diaria</th><th>Descuento</th><th>Pago neto</th><th>Observación</th><th></th></tr></thead><tbody>{data.rows.map(row=>{const key=String(row.workerId),draft=deductionDrafts[key];return <tr key={key}><td><b>{row.workerName}</b><small>{row.deductionSaved?"Cálculo guardado":"Propuesta según asistencia"}</small>{row.payCycleStartDay!==1&&<small>{payPeriod(row)}</small>}</td><td><input aria-label={`Días a descontar de ${row.workerName}`} type="number" min="0" max="31" step="1" value={draft?.days??"0"} onChange={event=>setDeductionDrafts(current=>({...current,[key]:{...current[key],days:event.target.value}}))}/></td><td><input aria-label={`Horas a descontar de ${row.workerName}`} type="number" min="0" max="744" step="1" value={draft?.hours??"0"} onChange={event=>setDeductionDrafts(current=>({...current,[key]:{...current[key],hours:event.target.value}}))}/></td><td><input aria-label={`Minutos a descontar de ${row.workerName}`} type="number" min="0" max="59" step="1" value={draft?.minutes??"0"} onChange={event=>setDeductionDrafts(current=>({...current,[key]:{...current[key],minutes:event.target.value}}))}/></td><td><span className="payrollWorkday"><input aria-label={`Jornada diaria de ${row.workerName}`} type="number" min="1" max="24" step="0.25" value={draft?.workdayHours??"5"} onChange={event=>setDeductionDrafts(current=>({...current,[key]:{...current[key],workdayHours:event.target.value}}))}/> h</span></td><td><strong>{money.format(row.deductionCents/100)}</strong></td><td><strong className="payrollNet">{money.format(row.netPaymentCents/100)}</strong></td><td><input className="payrollDeductionNote" aria-label={`Observación del descuento de ${row.workerName}`} maxLength={300} value={draft?.note??""} placeholder="Ej. Inasistencia injustificada" onChange={event=>setDeductionDrafts(current=>({...current,[key]:{...current[key],note:event.target.value}}))}/></td><td><button className="teamPrimary" type="button" disabled={savingDeduction===key} onClick={()=>void saveDeduction(row)}>{savingDeduction===key?"Guardando…":"Calcular y guardar"}</button></td></tr>})}</tbody></table></div>
      {!data.rows.length&&<div className="ownerEmpty"><h3>Sin horas registradas</h3><p>TikTime no encontró jornadas en el mes seleccionado.</p></div>}
      <div className="payrollDetailHeading"><div><p>DETALLE DIARIO</p><h3>Días y horas exactas</h3></div><span>{visibleDays.length} registros</span></div>
      <div className="payrollFilters"><label>Trabajador<select value={workerFilter} onChange={event=>setWorkerFilter(event.target.value)}><option value="all">Todos</option>{data.rows.map(row=><option key={row.workerId} value={row.workerId}>{row.workerName}</option>)}</select></label><label>Estado<select value={dayFilter} onChange={event=>setDayFilter(event.target.value)}><option value="all">Todos los días</option><option value="worked">Días trabajados</option><option value="missing">Días sin registro</option><option value="manual">Correcciones manuales</option><option value="completed">Jornadas completas</option><option value="incomplete">Jornadas incompletas</option></select></label></div>
      <div className="payrollTableWrap"><table className="payrollTable payrollDailyTable"><thead><tr><th>Fecha</th><th>Trabajador</th><th>Entrada</th><th>Salida</th><th>Horas programadas</th><th>Horas efectivas</th><th>Refrigerio</th><th>Extra</th><th>Déficit</th><th>Estado</th><th>Acción</th></tr></thead><tbody>{visibleDays.map((day,index)=><tr key={`${day.workerId}-${day.workDate}-${index}`} className={day.status==="SinRegistro"?"payrollMissingDay":""}><td>{dateLabel(day.workDate)}</td><td><b>{day.workerName}</b></td><td>{clock(day.startedAt)}</td><td>{clock(day.endedAt)}</td><td>{day.scheduledMinutes?exact(day.scheduledMinutes*60):"Día libre"}</td><td>{exact(day.effectiveSeconds)}</td><td>{exact(day.breakSeconds)}</td><td>{exact(day.extraSeconds)}</td><td>{exact(day.deficitSeconds)}</td><td><span className={`payrollDayStatus payrollDayStatus-${day.status}`}>{day.statusLabel}</span>{day.manual&&<small className="payrollManualNote">{day.note}</small>}</td><td>{(day.status==="SinRegistro"||day.manual)?<button type="button" className="payrollEditAttendance" onClick={()=>editAttendance(day)}>{day.manual?"Editar":"Registrar asistencia"}</button>:<span aria-label="Registro original de TikTime">—</span>}</td></tr>)}</tbody></table></div>
      {!visibleDays.length&&<div className="ownerEmpty"><h3>No hay registros con este filtro</h3><p>Cambia el trabajador o el estado seleccionado.</p></div>}
      <div className="payrollDetailHeading"><div><p>ACTIVIDAD RAHY</p><h3>Lo realizado en el sistema</h3></div><span>{visibleActivities.length} acciones registradas</span></div>
      <p className="payrollActivityHelp">Se muestran cambios auditados en pedidos y calzados. Vincula cada trabajador con su cuenta RAHY para atribuirlos correctamente.</p>
      <div className="payrollTableWrap"><table className="payrollTable payrollActivityTable"><thead><tr><th>Fecha y hora</th><th>Trabajador</th><th>Área</th><th>Acción</th><th>Referencia</th></tr></thead><tbody>{visibleActivities.map((activity,index)=><tr key={`${activity.workerId}-${activity.at}-${index}`}><td>{new Date(activity.at).toLocaleString("es-PE",{timeZone:"America/Lima"})}</td><td><b>{activity.workerName}</b></td><td>{activity.category}</td><td>{activity.action}</td><td>{activity.category==="Pedido"?<a href={`/admin-pedidos/historial?id=${encodeURIComponent(activity.reference)}`}>{activity.reference} →</a>:<a href="/administrador/calzados">Calzado {activity.reference} →</a>}</td></tr>)}</tbody></table></div>
      {!visibleActivities.length&&<div className="ownerEmpty"><h3>Sin actividad vinculada</h3><p>Selecciona la cuenta RAHY del trabajador y guarda el vínculo, o cambia el mes consultado.</p></div>}
      <p className="payrollUpdated">Sincronizado: {new Date(data.generatedAt).toLocaleString("es-PE",{timeZone:"America/Lima"})}</p>
    </>}
    {attendance&&createPortal(<div className="teamOverlay"><form className="teamDialog payrollAttendanceDialog" onSubmit={saveAttendance} role="dialog" aria-modal="true" aria-labelledby="attendance-title">
      <p>CORRECCIÓN MANUAL</p><h2 id="attendance-title">Registrar asistencia</h2>
      <div className="payrollAttendanceSummary"><b>{attendance.day.workerName}</b><span>{dateLabel(attendance.day.workDate)}</span></div>
      <p className="teamConfirmCopy">Úsalo cuando el trabajador sí asistió, pero olvidó registrar su jornada en TikTime. El cambio quedará marcado como manual.</p>
      {attendanceError&&<p className="teamAlert" role="alert">{attendanceError}</p>}
      <div className="payrollAttendanceFields"><label>Hora de entrada<input type="time" required value={attendance.startTime} onChange={event=>setAttendance(current=>current&&({...current,startTime:event.target.value}))}/></label><label>Hora de salida<input type="time" required value={attendance.endTime} onChange={event=>setAttendance(current=>current&&({...current,endTime:event.target.value}))}/></label><label>Refrigerio (minutos)<input type="number" required min="0" max="1440" step="1" value={attendance.breakMinutes} onChange={event=>setAttendance(current=>current&&({...current,breakMinutes:event.target.value}))}/></label></div>
      <label>Observación <span>Obligatoria para dejar constancia de la corrección.</span><textarea required maxLength={300} value={attendance.note} onChange={event=>setAttendance(current=>current&&({...current,note:event.target.value}))}/></label>
      <div className="teamDialogActions"><button type="button" disabled={savingAttendance} onClick={()=>setAttendance(null)}>Cancelar</button><button className="teamPrimary" disabled={savingAttendance} type="submit">{savingAttendance?"Guardando…":"Guardar asistencia"}</button></div>
    </form></div>,document.body)}
  </section>;
}
