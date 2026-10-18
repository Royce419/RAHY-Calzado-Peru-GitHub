"use client";
import {useEffect, useState} from 'react';
import type {Promotion} from './promotions';

/** Update prices at boundaries, rather than rerendering the entire store every second. */
export function usePromotionTime(promotions: (Promotion | null | undefined)[]) {
  const [now, setNow] = useState(0);
  const boundaries = promotions.flatMap(p => p ? [p.startsAt, p.endsAt] : []).join('|');
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const sync = () => {
      clearTimeout(timer);
      const time = Date.now(); setNow(time);
      const next = boundaries.split('|').map(Date.parse).filter(value => value > time).sort((a,b) => a-b)[0];
      if (next) timer = setTimeout(sync, Math.min(next - time + 10, 2_147_483_647));
    };
    sync(); window.addEventListener('focus', sync); document.addEventListener('visibilitychange', sync);
    return () => {clearTimeout(timer); window.removeEventListener('focus', sync); document.removeEventListener('visibilitychange', sync);};
  }, [boundaries]);
  return now;
}
