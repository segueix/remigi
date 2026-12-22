import { useEffect, useEffectEvent, useState, type CSSProperties, type ReactNode, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { HandShape } from './HandShape';
import './GestureGuide.css';

import { gestureKey, guidesEnabled, markViewed, views, type GuideGame } from '../state/gesturePrefs';

export type GuideVisit = RefObject<boolean>;
export interface Gesture {
  from: string;
  to: string;
  piece: ReactNode;
  swap?: ReactNode;
  color?: boolean;
}
interface Props {
  game: GuideGame;
  /** Compartit per les partides obertes sense sortir del minijoc (p. ex. el dau). */
  visit: GuideVisit;
  gestures(second: boolean): Gesture[];
  onActive?(active: boolean): void;
}

const duration = 2450;

function center(selector: string) {
  const box = document.querySelector(selector)?.getBoundingClientRect();
  if (!box?.width || !box.height) return;
  const x = box.left + box.width / 2;
  const y = box.top + box.height / 2;
  if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) return;
  return { x, y, w: box.width, h: box.height };
}

// Les coordenades es mesuren quan el tauler ja té la seva mida real.
function locate(options: Gesture[]) {
  for (const step of options) {
    const a = center(step.from);
    const b = center(step.to);
    if (!a || !b) continue;
    const style = {
      '--gest-ms': duration + 'ms',
      '--gest-x': a.x + 'px', '--gest-y': a.y + 'px',
      '--gest-dx': b.x - a.x + 'px', '--gest-dy': b.y - a.y + 'px',
      '--gest-w': a.w + 'px', '--gest-h': a.h + 'px',
      '--gest-tw': b.w + 'px', '--gest-th': b.h + 'px',
      '--gest-fit': Math.min(1, b.w / a.w, b.h / a.h),
      '--gest-flip': Math.max(a.x, b.x) > innerWidth - 50 ? -1 : 1,
      '--gest-up': Math.max(a.y, b.y) > innerHeight - 80 ? -1 : 1,
    } as CSSProperties;
    return { ...step, style };
  }
}

/** Una còpia visual sense events. No simula tocs ni modifica la partida. */
export function GestureGuide({ game, visit, gestures, onActive }: Props) {
  const [step, setStep] = useState<ReturnType<typeof locate>>();
  const plan = useEffectEvent((second: boolean) => locate(gestures(second)));
  const active = useEffectEvent((value: boolean) => onActive?.(value));

  useEffect(() => {
    const key = gestureKey(game);
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    if (!guidesEnabled() || visit.current || reduced.matches || views(key) >= 2) return;
    let showing = false;
    const listeners = new AbortController();
    const options = { capture: true, passive: true, signal: listeners.signal };
    const stop = () => {
      clearTimeout(timer);
      listeners.abort();
      if (showing) {
        showing = false;
        active(false);
        setStep(undefined);
      }
    };
    // Triar un nivell al mapa encara no és jugar.
    const inDialog = (target?: EventTarget | null) => target instanceof Element && !!target.closest('dialog');
    const cancel = (event?: Event) => {
      if (inDialog(event?.target)) return;
      visit.current = true;
      stop();
    };
    const show = () => {
      if (document.hidden || visit.current) return;
      if (document.querySelector('dialog[open]')) {
        timer = window.setTimeout(show, 320);
        return;
      }
      const count = views(key);
      if (count >= 2) return stop();
      const next = plan(count === 1);
      if (!next) return;
      visit.current = showing = true;
      markViewed(key, count + 1);
      active(true);
      setStep(next);
      window.addEventListener('scroll', cancel, options);
      window.addEventListener('resize', cancel, options);
      timer = window.setTimeout(stop, duration);
    };
    let timer = window.setTimeout(show, 320);
    for (const event of ['pointerdown', 'touchstart', 'keydown', 'wheel']) {
      window.addEventListener(event, cancel, options);
    }
    reduced.addEventListener('change', cancel, options);
    document.addEventListener('visibilitychange', () => {
      if (showing) stop();
      else if (!document.hidden) {
        clearTimeout(timer);
        timer = window.setTimeout(show, 320);
      }
    }, options);
    return stop;
  }, [game, visit]);

  if (!step) return null;
  return createPortal(
    <div className="gest-guia" data-gest={game} style={step.style} aria-hidden="true" inert>
      <span className="gest-desti" />
      {step.swap && <span className="gest-peca gest-canvi">{step.swap}</span>}
      <span className="gest-viatge">
        <span className={step.color ? 'gest-peca cd-color' : 'gest-peca'}>{step.piece}</span>
        <span className="gest-toc" />
        <svg className="gest-ma" viewBox="-40 -10 100 120">
          <HandShape />
        </svg>
      </span>
    </div>,
    document.body,
  );
}
