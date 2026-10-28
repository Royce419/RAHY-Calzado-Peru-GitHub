'use client';
import {watchBrowserActivity} from '../../lib/browser-activity';

import Link from 'next/link';
import Attention from './Attention';
import CatalogHistory from './CatalogHistory';
import PushSettings from './PushSettings';
import {useRouter} from 'next/navigation';
import {useEffect, useRef, useState} from 'react';
import type {StoreNotification} from '../../lib/store-notifications';
import styles from './store-control.module.css';

type Feed = {accountId: string; notifications: StoreNotification[]; updatedAt: string};
const keyFor = (account: string) => `rahy-notifications-read:${account}`;
function readSeen(account: string): string[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(keyFor(account)) || '[]');
    return Array.isArray(value) ? value.filter((id): id is string => typeof id === 'string').slice(-200) : [];
  } catch {return [];}
}
const date = (at: string) => new Date(at).toLocaleString('es-PE', {timeZone: 'America/Lima', dateStyle: 'short', timeStyle: 'short'});

export default function StoreControl({hideAmounts}: {hideAmounts: boolean}) {
  const router = useRouter();
  const [feed, setFeed] = useState<Feed | null>(null), [seen, setSeen] = useState<string[]>([]);
  const [error, setError] = useState(''), [busy, setBusy] = useState(true), [expired, setExpired] = useState(false);
  const [onlyUnread, setOnlyUnread] = useState(false), [reload, setReload] = useState(0);
  const account = useRef(''), fingerprint = useRef('');
  useEffect(() => {
    let active = true, running = false, sessionExpired = false, last = 0;
    const controller = new AbortController();
    const activity = watchBrowserActivity(() => void refresh(),120_000,"notificaciones");
    async function refresh() {
      if (running || sessionExpired || !activity.isActive() || Date.now() - last < 300000) return;
      last = Date.now();
      running = true; setBusy(true);
      const controllerForRequest = new AbortController();
      const timeout = setTimeout(() => controllerForRequest.abort(), 10000);
      const abort = () => controllerForRequest.abort();
      controller.signal.addEventListener('abort', abort, {once: true});
      try {
        const response = await fetch('/api/owner/notifications', {cache: 'no-store', signal: controllerForRequest.signal});
        if (!active) return;
        if (response.status === 403) {
          sessionExpired = true; account.current = ''; fingerprint.current = '';
          setFeed(null); setSeen([]); setExpired(true);
          throw new Error('Tu sesión terminó o no tiene acceso al panel.');
        }
        if (!response.ok) throw new Error('No se pudo actualizar. La actividad mostrada puede estar desactualizada.');
        const next = await response.json() as Feed;
        if (!active) return;
        if (typeof next.accountId !== 'string' || !next.accountId || !Array.isArray(next.notifications) || !Number.isFinite(Date.parse(next.updatedAt))) throw new Error('La respuesta de actividad no es válida.');
        if (account.current !== next.accountId) {
          account.current = next.accountId; setSeen(readSeen(next.accountId)); fingerprint.current = '';
        }
        const signature = JSON.stringify(next.notifications);
        const changed = fingerprint.current !== '' && fingerprint.current !== signature;
        fingerprint.current = signature;
        setFeed(next); setError(''); setExpired(false);
        if (changed) router.refresh();
      } catch (cause) {
        if (active) setError(cause instanceof Error ? cause.message : 'No se pudo actualizar la actividad.');
      } finally {
        clearTimeout(timeout); controller.signal.removeEventListener('abort', abort);
        running = false; if (active) setBusy(false);
      }
    }
    const onStorage = (event: StorageEvent) => {
      if (account.current && (event.key === keyFor(account.current) || event.key === null)) setSeen(readSeen(account.current));
    };
    void refresh();
    const timer = setInterval(() => void refresh(), 300000);
    document.addEventListener('visibilitychange', refresh); window.addEventListener('focus', refresh); window.addEventListener('storage', onStorage);
    return () => {
      active = false; activity.dispose(); controller.abort(); clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh); window.removeEventListener('focus', refresh); window.removeEventListener('storage', onStorage);
    };
  }, [reload, router]);
  const unread = feed?.notifications.filter(item => !seen.includes(item.id)) || [];
  const visible = onlyUnread ? unread : feed?.notifications || [];
  function markRead(ids: string[]) {
    if (!account.current) return;
    const next = [...new Set([...seen, ...ids])].slice(-200);
    setSeen(next);
    try {localStorage.setItem(keyFor(account.current), JSON.stringify(next));} catch { /* Revisión disponible durante esta visita. */ }
  }
  return <>
    <section className={styles.control} aria-labelledby="store-control-title">
      <div className={styles.intro}><span className={styles.eyebrow}>TIENDA RAHY</span><h2 id="store-control-title">Tu tienda, bajo control</h2><p>Publica calzados, administra los modelos a la venta y revisa lo que sucede en tu negocio.</p><Link href="/" target="_blank" rel="noopener noreferrer">Abrir la tienda ↗</Link></div>
      <div className={styles.actions}>
        <Link href="/administrador/calzados#publicar"><span aria-hidden="true">＋</span><strong>Agregar calzado</strong><small>Fotos, colores y precios</small></Link>
        <Link href="/administrador/calzados#gestionar"><span aria-hidden="true">◈</span><strong>Administrar catálogo</strong><small>Editar, retirar o restaurar modelos</small></Link>
        <Link href="/admin-pedidos"><span aria-hidden="true">▤</span><strong>Gestionar pedidos</strong><small>Cobros, preparación y entregas</small></Link>
      </div>
    </section>
    <Attention/>
    <CatalogHistory hideAmounts={hideAmounts}/>
    <section className={`ownerSection ${styles.notifications}`} id="notificaciones" aria-labelledby="store-notifications-title">
      <div className="ownerSectionHeading"><div><p>ACTIVIDAD DE LA TIENDA</p><h2 id="store-notifications-title">Notificaciones</h2></div><span className="ownerBadge" role="status" aria-live="polite">{feed ? `${unread.length} sin revisar` : expired ? 'Sin acceso' : error ? 'Sin conexión' : 'Consultando…'}</span></div>
      <PushSettings/>
      <p>Pedidos registrados, pagos que figuran como concluidos y nuevos clientes. Se actualiza cada 5 minutos mientras esta sección está visible y usas el panel; se pausa tras 2 minutos sin interacción.</p>
      <div className={styles.toolbar}>
        <label><input type="checkbox" checked={onlyUnread} onChange={event => setOnlyUnread(event.target.checked)}/>Solo sin revisar</label>
        <div><button type="button" disabled={busy} onClick={() => setReload(value => value + 1)}>{busy ? 'Actualizando…' : 'Actualizar'}</button><button type="button" disabled={!unread.length} onClick={() => markRead(unread.map(item => item.id))}>Marcar todas como revisadas</button></div>
      </div>
      {error && <p className={styles.error} role="alert">{error} {expired && <Link href="/mi-cuenta">Ir a Mi cuenta →</Link>}</p>}
      {!feed && !error && <p role="status">Consultando la actividad del negocio…</p>}
      {feed && <>
        <ul className={styles.list}>{visible.map(item => <li key={item.id} className={!seen.includes(item.id) ? styles.unread : undefined}>
          <span className={`${styles.icon} ${item.kind === 'payment' ? styles.paid : ''}`} aria-hidden="true">{item.kind === 'payment' ? '✓' : item.kind === 'customer' ? '◎' : '▤'}</span>
          <div className={styles.detail}><Link href={item.href} onClick={() => markRead([item.id])}>{item.title}</Link><p>{item.description}</p><time dateTime={item.at}>{date(item.at)}</time></div>
          <div className={styles.itemAction}>{item.totalCents !== null && <strong>{hideAmounts ? 'S/ ••••' : new Intl.NumberFormat('es-PE', {style: 'currency', currency: 'PEN'}).format(item.totalCents / 100)}</strong>}{!seen.includes(item.id) && <button type="button" onClick={() => markRead([item.id])} aria-label={`Marcar como revisada: ${item.title}`}>Revisada</button>}</div>
        </li>)}</ul>
        {!visible.length && <p className={styles.empty}>{onlyUnread ? 'Ya revisaste toda la actividad mostrada.' : 'Todavía no hay actividad registrada.'}</p>}
        <p className={styles.footnote}>Última consulta: {date(feed.updatedAt)} · Hora de Perú. Hasta 40 pedidos y 10 registros de clientes recientes. La revisión se guarda por cuenta en este navegador.</p>
      </>}
    </section>
  </>;
}
