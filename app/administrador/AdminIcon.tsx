import type {CSSProperties} from "react";

const paths = {
  overview: "M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z",
  attention: "M12 8v5 M12 17h.01 M10.3 3.9 2.4 18a2 2 0 0 0 1.7 3h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z",
  orders: "M8 3h8v4H8z M8 5H5v16h14V5h-3 M8 12h8 M8 16h5",
  catalog: "m12 3 9 5-9 5-9-5 9-5Z M3 8v9l9 5 9-5V8 M12 13v9 M7.5 5.5l9 5",
  quote: "M5 3h10l4 4v14H5z M14 3v5h5 M8 12h8 M8 16h5",
  cash: "M3 5h18v14H3z M3 9h18 M7 14h3 M15 14h2",
  chart: "M4 3v17h17 M8 15l4-5 4 2 5-7",
  returns: "M8 4 3 9l5 5 M3 9h12a6 6 0 0 1 0 12h-3",
  support: "M4 4h16v13H8l-4 4V4Z M8 8h8 M8 12h5",
  people: "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M15 3a4 4 0 0 1 0 8 M22 21v-2a4 4 0 0 0-3-3.9 M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z",
  video: "M3 5h12v14H3z M15 9l6-4v14l-6-4",
  delivery: "M3 5h11v13H3z M14 10h4l3 4v4h-7 M5 18a2 2 0 1 0 4 0 M15 18a2 2 0 1 0 4 0",
  mail: "M3 5h18v14H3z m0 0 9 7 9-7",
  bell: "M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9 M10 21h4",
  server: "M3 3h18v7H3z M3 14h18v7H3z M7 6.5h.01 M7 17.5h.01 M11 6.5h6 M11 17.5h6",
  shield: "m12 2 9 4v6c0 5-9 10-9 10S3 17 3 12V6l9-4Z m-4 10 3 3 5-6",
  arrow: "M5 12h14 m-6-6 6 6-6 6",
  external: "M14 3h7v7 M10 14 21 3 M21 14v7H3V3h7",
  menu: "M3 6h18 M3 12h18 M3 18h18",
  close: "m6 6 12 12 M6 18 18 6",
  chevron: "m9 5 7 7-7 7",
  history: "M3 11a9 9 0 1 1 2.6 7 M3 4v7h7 M12 7v5l3 2",
  search: "m21 21-4.35-4.35 M19 11a8 8 0 1 1-16 0 8 8 0 0 1 16 0Z",
  calendar: "M6 2v4 M18 2v4 M3 9h18 M5 4h14a2 2 0 0 1 2 2v15H3V6a2 2 0 0 1 2-2Z M7 13h4 M7 17h3 M14 13h3",
  plus: "M12 5v14 M5 12h14",
} as const;

export type AdminIconName = keyof typeof paths;
export default function AdminIcon({name, size = 20, style}: {name: AdminIconName; size?: number; style?: CSSProperties}) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={style}><path d={paths[name]}/></svg>;
}
