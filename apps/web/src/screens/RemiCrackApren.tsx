import { useEffect, useMemo, useRef, useState } from 'react';
import { rackTargets, placementOk } from '../remicrack/faristol';
import { findMatches, scoringMoves, swapped, type Pos } from '../remicrack/remicrack';
import type { State } from '../remicrack/partida';
import './RemiCrackApren.css';

const base = import.meta.env.BASE_URL + 'remicrack/';
const chapters = [
  [0, 'Presentació'],
  [5.5, 'El trio'],
  [12.5, 'L’escala'],
  [18.5, 'El faristol'],
  [30.5, 'El comodí'],
  [37.5, 'Els obstacles'],
  [44.5, 'Les tres estrelles'],
] as const;
const welcomeKey = 'remigi:remicrack:benvinguda-v1';
export function firstVisit() {
  try {
    return !localStorage.getItem(welcomeKey);
  } catch {
    return true;
  }
}
export function rememberVisit() {
  try {
    localStorage.setItem(welcomeKey, '1');
  } catch {
    /* Perfil temporal. */
  }
}

export function VideoLink({ open }: { open: () => void }) {
  return (
    <button type="button" className="rc-apren-link" onClick={open}>
      <img src={base + 'apren.webp'} width="52" height="52" alt="" />
      <span>Aprèn a jugar en 1 minut</span>
      <span aria-hidden="true">▶</span>
    </button>
  );
}

export function VideoLesson({ close }: { close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const [time, setTime] = useState(0);
  const [failed, setFailed] = useState(false);
  const [paused, setPaused] = useState(false);
  function jump(at: number) {
    const v = video.current!;
    v.currentTime = at;
    void v.play().catch(() => setPaused(true));
  }
  useEffect(() => {
    const d = dialog.current!,
      v = video.current!;
    d.showModal();
    void v.play().catch(() => setPaused(true));
    return () => {
      v.pause();
      d.close();
    };
  }, []);
  return (
    <dialog ref={dialog} className="rc-apren" aria-label="Vídeo de les normes" onCancel={close}>
      <div className="rc-apren-top">
        <strong>Com es juga?</strong>
        <button type="button" onClick={close}>
          Tanca ×
        </button>
      </div>
      {failed ? (
        <p role="alert">No s’ha pogut reproduir el vídeo. Comprova la connexió i torna-ho a provar.</p>
      ) : (
        <video
          ref={video}
          controls
          playsInline
          preload="none"
          src={base + 'apren-v3.mp4'}
          aria-label="RemiCrack amb veu i subtítols en català"
          onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
          onPlaying={() => setPaused(false)}
          onError={() => setFailed(true)}
        />
      )}
      {paused && !failed && (
        <button type="button" onClick={() => jump(time)}>
          Reprodueix
        </button>
      )}
      {!failed && (
        <nav aria-label="Capítols del vídeo">
          {chapters.map(([at, name], i) => (
            <button
              type="button"
              key={at}
              aria-current={time >= at && time < (chapters[i + 1]?.[0] ?? Infinity) ? 'true' : undefined}
              onClick={() => jump(at)}
            >
              <small>0:{String(Math.floor(at)).padStart(2, '0')}{at % 1 ? ',5' : ''}</small> {name}
            </button>
          ))}
        </nav>
      )}
    </dialog>
  );
}

const same = (a: Pos | null, b: Pos) => a?.row === b.row && a.col === b.col;
const target = (p: Pos) => '.remicrack-cel[data-fila="' + p.row + '"][data-col="' + p.col + '"]';

// Sempre es consulta el tauler actual. No es gasta cap pista ni es toca l'atzar.
export function suggest(s: State, step: number) {
  const { rack, rackPick, grid, cells, layout, selected } = s;
  if (rack && (step === 2 || rackPick !== null)) {
    for (const [slot, tile] of rack.tiles.entries()) {
      if (rackPick !== null && slot !== rackPick) continue;
      const best = rackTargets(grid, tile, layout.mask, cells)
        .filter((t) => placementOk(t.placement, rack.opened))
        .sort((a, b) => b.placement.value - a.placement.value)[0];
      if (best)
        return rackPick === null
          ? {
              selector: '.rc-faristol-fitxa:nth-child(' + (slot + 1) + ')',
              text: rack.opened ? 'Tria una fitxa del faristol' : 'Obre el faristol amb 30 punts o més',
            }
          : {
              selector: target(best.pos),
              text: rack.opened ? 'Canvia aquesta fitxa' : 'Toca aquí per sumar ' + best.placement.value + ' punts',
            };
    }
    if (rackPick !== null)
      return { selector: '.rc-faristol-fitxa:nth-child(' + (rackPick + 1) + ')', text: 'Torna a tocar-la per desmarcar-la' };
  }
  const options = scoringMoves(grid, layout.mask, cells).flatMap(([a, b]) => {
    if (selected && !same(selected, a) && !same(selected, b)) return [];
    const line = findMatches(swapped(grid, a, b))[0];
    if (!line) return [];
    return [{ a, b, kind: line.kind }];
  });
  const move = options.find((m) => m.kind === (step === 1 ? 'escala' : 'trio')) ?? options[0];
  if (!move) return selected ? { selector: target(selected), text: 'Torna a tocar-la per desmarcar-la' } : null;
  return {
    selector: target(same(selected, move.a) ? move.b : move.a),
    text: selected
      ? move.kind === 'trio'
        ? 'Ara aquí per fer un trio'
        : 'Ara aquí per fer una escala'
      : move.kind === 'trio'
        ? 'Trio · mateix número, colors diferents'
        : 'Escala · números seguits del mateix color',
  };
}

export function Guide({ game, step, stop }: { game: State; step: number; stop: () => void }) {
  const hint = useMemo(
    () => suggest(game, step),
    [game, game.grid, game.cells, game.selected, game.rack, game.rackPick, step],
  );
  const hand = useRef<SVGSVGElement>(null);
  useEffect(() => {
    const el = hint && document.querySelector<HTMLElement>(hint.selector);
    if (!el) return;
    const place = () => {
      const r = el.getBoundingClientRect();
      if (hand.current) {
        hand.current.style.left = r.left + r.width / 2 + 'px';
        hand.current.style.top = r.top + r.height / 2 + 'px';
      }
    };
    const obs = new ResizeObserver(place);
    obs.observe(el);
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    place();
    return () => {
      obs.disconnect();
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place, true);
    };
  }, [hint]);
  return (
    <div className="rc-guia">
      <span role="status">
        {step + 1}/3 · {hint?.text ?? 'Tria una jugada'}
      </span>
      <button type="button" onClick={stop}>
        Salta
      </button>
      {hint && (
        <svg ref={hand} className="rc-guia-dit" aria-hidden="true" viewBox="0 0 74 90">
          <circle cx="20" cy="16" r="13" fill="#ffca4566" stroke="#ffe284" strokeWidth="3" />
          <path
            d="M25 51 14 19Q12 8 22 12L34 38Q38 31 44 36Q49 30 55 37Q64 32 68 45L70 63 64 77 38 86 13 68Q1 55 12 54L26 62Z"
            fill="#13243fbf"
            stroke="white"
            strokeWidth="3"
          />
        </svg>
      )}
    </div>
  );
}
