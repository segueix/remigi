import { useEffect, useState } from 'react';
import { dayKey, msUntilNextDay } from './daily';

/** El dia d’avui a Barcelona. Canvia a mitjanit, també si l’app havia quedat amagada. */
export function useToday() {
  const [day, setDay] = useState(dayKey);
  useEffect(() => {
    let timer: number;
    function refresh() {
      window.clearTimeout(timer);
      setDay(dayKey());
      timer = window.setTimeout(refresh, Math.min(60_000, msUntilNextDay() + 50));
    }
    refresh();
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('pageshow', refresh);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', refresh);
      window.removeEventListener('pageshow', refresh);
    };
  }, []);
  return day;
}
