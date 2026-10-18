"use client";
import {useEffect, useState} from 'react';
import styles from './promotions.module.css';

export default function PromotionCountdown({endsAt}: {endsAt: string}) {
  const [now, setNow] = useState(0);
  useEffect(() => {
    const update = () => setNow(Date.now()); update();
    const timer = setInterval(update, 1000);
    document.addEventListener('visibilitychange', update);
    return () => {clearInterval(timer); document.removeEventListener('visibilitychange', update);};
  }, []);
  const remaining = Math.max(0, Math.ceil((Date.parse(endsAt) - now) / 1000));
  if (!now) return <span className={styles.countdown}>Promoción de 24 horas</span>;
  if (!Number.isFinite(remaining) || remaining === 0) return <span className={styles.countdown}>Promoción finalizada</span>;
  const digits = [Math.floor(remaining / 3600), Math.floor(remaining / 60) % 60, remaining % 60].map(value => String(value).padStart(2, '0'));
  return <div className={styles.countdown} aria-live="off"><span className={styles.dot} aria-hidden="true"/><span>Termina en</span><time dateTime={endsAt} title={`Finaliza: ${new Date(endsAt).toLocaleString('es-PE', {timeZone: 'America/Lima'})} (hora de Perú)`} aria-label={`Quedan ${digits[0]} horas, ${digits[1]} minutos y ${digits[2]} segundos`}>{digits.join(' : ')}</time></div>;
}
