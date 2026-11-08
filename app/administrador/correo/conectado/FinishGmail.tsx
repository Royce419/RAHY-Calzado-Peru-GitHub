"use client";
import {useEffect, useRef, useState} from "react";
import Link from "next/link";

export default function FinishGmail({result}: {result: string}) {
  const started = useRef(false), active = useRef(false);
  const [error, setError] = useState("");
  useEffect(() => {
    active.current = true;
    if (!started.current) {
      started.current = true;
      if (result !== "complete") window.location.replace(`/administrador/correo?conexion=${encodeURIComponent(result)}`);
      else void (async () => {
        try {
          const response = await fetch("/api/owner/mail/complete", {method: "POST", signal: AbortSignal.timeout(20000)});
          const data = await response.json() as {error?: string};
          if (!response.ok) throw new Error(data.error || "No se pudo completar la conexión.");
          if (active.current) window.location.replace("/administrador/correo?conexion=connected");
        } catch (cause) {if (active.current) setError(cause instanceof Error ? cause.message : "No se pudo completar la conexión.");}
      })();
    }
    return () => {active.current = false;};
  }, [result]);
  return <main style={{maxWidth: 640, margin: "80px auto", padding: 24}}><h1>Conexión con Gmail</h1>
    {error ? <p role="alert">{error}</p> : <p role="status">Estamos comprobando tu sesión de propietario y completando la conexión…</p>}
    <Link href="/administrador/correo">Volver al correo de ventas</Link>
  </main>;
}
