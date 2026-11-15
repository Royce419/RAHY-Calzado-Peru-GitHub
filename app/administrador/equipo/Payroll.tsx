"use client";
import {useCallback, useEffect, useState} from "react";

type PayrollRow = {
  workerId: number; workerName: string; email: string; daysWorked: number; completedDays: number; incompleteDays: number;
  totalEffectiveSeconds: number; totalBreakSeconds: number; totalDeficitSeconds: number; totalExtraSeconds: number;
  hourlyRateCents: number; paymentCents: number;
};
type PayrollData = {from: string; to: string; generatedAt: string; rows: PayrollRow[]; totalPaymentCents: number};
const money = new Intl.NumberFormat("es-PE", {style: "currency", currency: "PEN"});
function hours(seconds: number) { return `${(seconds / 3600).toLocaleString("es-PE", {minimumFractionDigits: 2, maximumFractionDigits: 2})} h`; }

export default function Payroll({initialMonth, memberEmails}: {initialMonth: string; memberEmails: string[]}) {
  const [month, setMonth] = useState(initialMonth), [data, setData] = useState<PayrollData | null>(null);
  const [rates, setRates] = useState<Record<string, string>>({}), [busy, setBusy] = useState(true), [saving, setSaving] = useState(""), [error, setError] = useState("");
  const linked = new Set(memberEmails.map(email => email.toLowerCase()));
  const load = useCallback(async (selected: string) => {
    setBusy(true); setError("");
    try {
      const response = await fetch(`/api/owner/payroll?month=${encodeURIComponent(selected)}`, {cache: "no-store"});
      const result = await response.json() as PayrollData & {error?: string};
      if (!response.ok) throw new Error(result.error || "No se pudo cargar la planilla.");
      setData(result);
      setRates(Object.fromEntries(result.rows.map(row => [String(row.workerId), (row.hourlyRateCents / 100).toFixed(2)])));
    } catch (cause) { setData(null); setError(cause instanceof Error ? cause.message : "No se pudo cargar la planilla."); }
    finally { setBusy(false); }
  }, []);
  useEffect(() => {
    let active = true;
    queueMicrotask(() => { if (active) void load(initialMonth); });
    return () => { active = false; };
  }, [initialMonth, load]);

  async function save(row: PayrollRow) {
    const key = String(row.workerId), value = Number(rates[key]);
    if (!Number.isFinite(value) || value < 0 || value > 100000 || !/^\d{1,6}(\.\d{0,2})?$/.test(rates[key] || "")) { setError("La tarifa debe ser un importe válido con hasta dos decimales."); return; }
    setSaving(key); setError("");
    try {
      const response = await fetch("/api/owner/payroll", {method: "PATCH", headers: {"Content-Type": "application/json"}, body: JSON.stringify({workerId: row.workerId, email: row.email, hourlyRateCents: Math.round(value * 100)})});
      const result = await response.json() as {error?: string};
      if (!response.ok) throw new Error(result.error || "No se pudo guardar la tarifa.");
      await load(month);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "No se pudo guardar la tarifa."); }
    finally { setSaving(""); }
  }

  const totalSeconds = data?.rows.reduce((sum, row) => sum + row.totalEffectiveSeconds, 0) ?? 0;
  return <section className="ownerSection payrollSection" aria-labelledby="payroll-title">
    <div className="ownerSectionHeading"><div><p>TIKTIME + RAHY</p><h2 id="payroll-title">Horas y pago mensual</h2></div><label className="payrollMonth">Mes<input type="month" value={month} min="2020-01" max="2100-12" onChange={event => {const selected=event.target.value;setMonth(selected);void load(selected);}}/></label></div>
    <p>RAHY consulta las horas efectivas registradas en TikTime y calcula el pago con la tarifa por hora de cada trabajador. La sincronización es de solo lectura y no modifica marcaciones.</p>
    <p className="payrollDisclaimer">Cálculo: horas efectivas × tarifa por hora. Bonos, descuentos, impuestos y beneficios laborales no están incluidos.</p>
    {error && <p className="teamAlert" role="alert">{error}</p>}
    {busy && <p className="payrollLoading" role="status">Sincronizando con TikTime…</p>}
    {data && <>
      <div className="payrollStats"><article><span>Horas efectivas</span><strong>{hours(totalSeconds)}</strong></article><article><span>Pago calculado</span><strong>{money.format(data.totalPaymentCents / 100)}</strong></article><article><span>Trabajadores</span><strong>{data.rows.length}</strong></article></div>
      <div className="payrollTableWrap"><table className="payrollTable"><thead><tr><th>Trabajador</th><th>Días</th><th>Horas efectivas</th><th>Horas extra</th><th>Déficit</th><th>Tarifa/hora</th><th>Pago calculado</th><th></th></tr></thead><tbody>{data.rows.map(row => <tr key={row.workerId}>
        <td><b>{row.workerName}</b><small>{row.email || "Sin correo en TikTime"}</small><em className={row.email && linked.has(row.email) ? "payrollLinked" : "payrollUnlinked"}>{row.email && linked.has(row.email) ? "Vinculado a RAHY" : "Solo en TikTime"}</em></td>
        <td>{row.daysWorked}</td><td>{hours(row.totalEffectiveSeconds)}</td><td>{hours(row.totalExtraSeconds)}</td><td>{hours(row.totalDeficitSeconds)}</td>
        <td><span className="payrollRate">S/ <input aria-label={`Tarifa por hora de ${row.workerName}`} type="number" min="0" max="100000" step="0.01" disabled={saving === String(row.workerId)} value={rates[String(row.workerId)] ?? "0.00"} onChange={event => setRates(current => ({...current, [String(row.workerId)]: event.target.value}))}/></span></td>
        <td><strong>{money.format(row.paymentCents / 100)}</strong></td><td><button className="teamPrimary" type="button" disabled={saving === String(row.workerId)} onClick={() => void save(row)}>{saving === String(row.workerId) ? "Guardando…" : "Guardar tarifa"}</button></td>
      </tr>)}</tbody></table></div>
      {!data.rows.length && <div className="ownerEmpty"><h3>Sin horas registradas</h3><p>TikTime no encontró jornadas en el mes seleccionado.</p></div>}
      <p className="payrollUpdated">Sincronizado: {new Date(data.generatedAt).toLocaleString("es-PE", {timeZone: "America/Lima"})}</p>
    </>}
  </section>;
}
