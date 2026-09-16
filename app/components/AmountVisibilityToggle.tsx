"use client";
import "./amount-visibility.css";

export default function AmountVisibilityToggle({ hidden, onToggle }: {
  hidden: boolean | null; onToggle: () => void;
}) {
  return <div className="amountVisibility"><button type="button" onClick={onToggle} disabled={hidden === null} aria-pressed={hidden !== false}>
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>{hidden !== false && <path d="m3 3 18 18"/>}</svg>
    {hidden !== false ? "Mostrar importes" : "Ocultar importes"}
  </button></div>;
}
