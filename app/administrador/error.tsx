"use client";
export default function DashboardError({reset}:{reset:()=>void}){
 return <main style={{padding:40}}><h1>No se pudo cargar el panel</h1><p>Inténtalo nuevamente en unos momentos.</p><button onClick={reset}>Reintentar</button></main>;
}
