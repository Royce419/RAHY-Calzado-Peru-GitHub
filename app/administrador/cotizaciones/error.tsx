"use client";
export default function ErrorPage({reset}:{reset:()=>void}){return <main style={{padding:40}}><h1>No se pudieron cargar las cotizaciones</h1><p>Vuelve a intentarlo. Tus cotizaciones guardadas se conservan.</p><button onClick={reset}>Reintentar</button></main>;}
