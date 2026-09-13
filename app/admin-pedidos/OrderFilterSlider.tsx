"use client";
import { useId } from "react";

export default function OrderFilterSlider({label, options, value, counts, onChange}: {
  label: string; options: readonly string[]; value: string; counts: Record<string, number>; onChange: (value: string) => void;
}) {
  const id = useId();
  const index = Math.max(0, options.indexOf(value));
  return <div className="orderFilterSlider">
    <label htmlFor={id}>{label}</label>
    <div className="orderFilterValue">
      <button type="button" aria-label={`${label}: opción anterior`} disabled={index === 0} onClick={() => onChange(options[index - 1])}>‹</button>
      <span><strong>{value}</strong><b>{counts[value] || 0}</b></span>
      <button type="button" aria-label={`${label}: opción siguiente`} disabled={index === options.length - 1} onClick={() => onChange(options[index + 1])}>›</button>
    </div>
    <input id={id} type="range" min={0} max={options.length - 1} step={1} value={index}
      aria-valuetext={`${value}, ${counts[value] || 0} pedidos`} onChange={event => onChange(options[Number(event.target.value)])}/>
    <div className="orderFilterStops" aria-hidden="true">{options.map(option => <i key={option} className={option === value ? "selected" : ""}/>)}</div>
  </div>;
}
