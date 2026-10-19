/**
 * FUNCIÓN PRINCIPAL: Pestañas accesibles de Pedido, Pagos y Envío; conservan montado el contenido al cambiar de sección.
 * Mapa del proyecto: docs/GUIA_DEL_CODIGO.md
 */
"use client";
import { Children, useId, useRef, useState, type ReactNode } from "react";

export default function OrderManagementTabs({children,initialTab=0}: {children: ReactNode;initialTab?:number}) {
  const [active, setActive] = useState(initialTab);
  const [previousInitialTab, setPreviousInitialTab] = useState(initialTab);
  if (initialTab !== previousInitialTab) {
    setPreviousInitialTab(initialTab);
    setActive(initialTab);
  }
  const id = useId();
  const buttons = useRef<Array<HTMLButtonElement | null>>([]);
  const labels = ["Pedido", "Pagos", "Envío"];
  return <div className="orderManagementTabs">
    <div className="orderManagementNav" role="tablist" aria-label="Secciones de gestión del pedido">
      {labels.map((label, index) => <button key={label} ref={element => {buttons.current[index] = element;}}
        type="button" role="tab" id={`${id}-tab-${index}`} aria-controls={`${id}-panel-${index}`}
        aria-selected={active === index} tabIndex={active === index ? 0 : -1}
        onClick={() => setActive(index)} onKeyDown={event => {
          const next = event.key === "ArrowRight" ? (index + 1) % 3 : event.key === "ArrowLeft" ? (index + 2) % 3 : event.key === "Home" ? 0 : event.key === "End" ? 2 : null;
          if (next === null) return;
          event.preventDefault(); setActive(next); buttons.current[next]?.focus();
        }}><span>{index + 1}</span>{label}</button>)}
    </div>
    {Children.toArray(children).map((panel, index) => <div key={index} className="orderManagementPanel"
      id={`${id}-panel-${index}`} role="tabpanel" aria-labelledby={`${id}-tab-${index}`} hidden={active !== index}>
      {panel}
    </div>)}
  </div>;
}
