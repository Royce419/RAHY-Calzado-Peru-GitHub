/**
 * FUNCIÓN PRINCIPAL: Iconos del panel administrativo.
 * Mapa del proyecto: docs/GUIA_DEL_CODIGO.md
 */
type IconName = "orders" | "sales" | "paid" | "balance" | "delivery";
const paths: Record<IconName, string> = {
  orders: "M9 5H5v16h14V5h-4 M9 3h6v4H9z M8 12h8 M8 16h5",
  sales: "M4 19h16 M6 15v-4 M12 15V7 M18 15V3",
  paid: "M20 7v13H4V5h13 M8 13l3 3 8-9",
  balance: "M20 8V5H4v15h16v-6 M14 8h7v6h-7z M17 11h1",
  delivery: "M3 5h11v13H3z M14 10h4l3 4v4h-7 M5 18a2 2 0 1 0 4 0 M15 18a2 2 0 1 0 4 0",
};
export default function PanelIcon({ name }: { name: IconName }) {
  return <svg className="panelIcon" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name]} /></svg>;
}
