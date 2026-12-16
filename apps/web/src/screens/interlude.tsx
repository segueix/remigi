import { useEffect, useRef, useState } from 'react';
import { SoundToggle } from '../components/SoundToggle';
import { resyncCountdown, startCountdown, tickCountdown } from '../lliga/countdown';
import { useMusicPrefs } from '../musica/useMusicPrefs';
import { perfilDe } from '../piano/perfils';
import { usePianoMusic, usePianoNow } from '../piano/usePianoMusic';

/**
 * Les peces comunes de les pantalles de relax entre partides (la lliga i el
 * repte): el compte enrere (30 segons al repte, un minut a la lliga) i la
 * música de piano del joc, composta en aquell moment.
 */

/** Els segons de relax entre partida i partida del repte. */
export const INTERLUDE_SECONDS = 30;

/** Entre jornada i jornada de la lliga, un minut. */
export const LEAGUE_INTERLUDE_SECONDS = 60;

/**
 * El compte enrere: només corre amb l'app a la vista (amb la pestanya amagada
 * es queda quiet, i la música també), perquè cap partida no comenci sense
 * ningú davant. En canviar la visibilitat es torna a prendre el temps: si el
 * mòbil ha suspès els temporitzadors en segon pla, l'estona amagada no es
 * descompta (vegeu `countdown.ts`). A zero crida `onDone` una sola vegada.
 */
export function useInterludeCountdown(onDone: () => void, seconds: number = INTERLUDE_SECONDS) {
  const [left, setLeft] = useState(seconds * 1000);
  const clock = useRef(startCountdown(seconds * 1000, performance.now()));
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;

  useEffect(() => {
    clock.current = startCountdown(seconds * 1000, performance.now());
    let done = false;
    const onVisibility = () => {
      clock.current = resyncCountdown(clock.current, performance.now());
    };
    document.addEventListener('visibilitychange', onVisibility);
    const timer = setInterval(() => {
      const hidden = document.hidden;
      clock.current = tickCountdown(clock.current, performance.now(), hidden);
      setLeft(clock.current.left);
      if (clock.current.left <= 0 && !done) {
        done = true;
        clearInterval(timer);
        onDoneRef.current();
      }
    }, 200);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [seconds]);

  return {
    seconds: Math.max(0, Math.ceil(left / 1000)),
    /** Segons passats des del principi: la música hi comença si ha trigat a compondre's. */
    elapsed: () => Math.max(0, (seconds * 1000 - clock.current.left) / 1000),
  };
}

/**
 * La música: el piano del joc (la lliga o el repte), el mateix que sonava a la
 * partida, que continua sense tall durant la pausa (vegeu `piano/motor.ts`).
 * Cada peça és nova i no s'acaba mai; es compon per a l'edat triada a la
 * configuració.
 */
export function useInterludeMusic(joc: 'lliga' | 'repte') {
  const [music, setMusic] = useMusicPrefs();
  const musicOn = music.on && music.volume > 0;
  const { edat } = usePianoMusic(joc);
  const now = usePianoNow(musicOn);
  const perfil = perfilDe(joc, edat);
  const playing = now && now.joc === joc && now.info ? `piano · ${perfil.nom} · ${now.info.key}` : null;
  return {
    musicOn,
    playing,
    toggle: () => setMusic({ ...music, on: !musicOn, volume: music.volume > 0 ? music.volume : 60 }),
  };
}

/** «comença en 27», gran. */
export function InterludeCountdown({ seconds }: { seconds: number }) {
  return (
    <p className="interludi-compte" role="timer" aria-label={`Comença en ${seconds} segons`}>
      <span className="muted">comença en</span>
      <strong>{seconds}</strong>
    </p>
  );
}

/** La peça que sona (o que s'està component) i el botó per silenciar-la. */
export function InterludeMusic({
  musicOn,
  playing,
  toggle,
}: {
  musicOn: boolean;
  playing: string | null;
  toggle(): void;
}) {
  return (
    <p className="interludi-musica small">
      <SoundToggle kind="music" on={musicOn} onToggle={toggle} label={musicOn ? 'Silencia' : 'Posa música'} className="secondary" />
      {musicOn ? (
        playing ? (
          <span title="Piano de cua compost ara mateix per l’app: cada vegada és una peça nova i no s’acaba mai">Sona: {playing}</span>
        ) : (
          <span className="muted">Component la música…</span>
        )
      ) : (
        <span className="muted">Sense música</span>
      )}
    </p>
  );
}

/** La partida o la jornada que toca, gran i en un requadre. */
export function InterludeBox({ label, value, total }: { label: string; value: number; total: number }) {
  return (
    <div className="interludi-jornada">
      <span id="interludi-titol" className="interludi-jornada-text">
        {label}
      </span>
      <span className="interludi-jornada-num">
        {value}
        <small>/{total}</small>
      </span>
    </div>
  );
}
