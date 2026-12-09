import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { TileColor } from '@remigi/core';
import { ColorShape } from '../components/TileView';
import { BackIcon, GiftIcon, MusicIcon, SpeakerIcon } from '../components/icons';
import { HELP_INFO, RemiCrackHelpIcon } from './RemiCrackAjudes';
import { ELEMENTS, debutsAt, type ElementId } from '../remicrack/elements';
import { ElementSample } from './RemiCrackPeces';
import { RemiCrackInstal } from './RemiCrackInstal';
import { RemiCrackComparteix } from './RemiCrackComparteix';
import { CofreArt } from './RemiCrackCofre';
import { CHEST_NAMES, chestReached, chestsBetween, type Chest } from '../remicrack/cofres';
import { PRIZE_IDS, LEVELS_PER_DAY, dayKey, formatPlayTime, giftOf, type Helps, type Marks } from '../remicrack/desat';
import {
  MID,
  SPACING,
  WORLD_W,
  chapterBounds,
  chapterMap,
  chapterOf,
  chapterRope,
  glowDefs,
  isChristmas,
  lightAt,
  nodePos,
} from '../remicrack/cami';
import { CHAPTER_LENGTH } from '../remicrack/nivells';

/** El número d'un nivell fet amb fitxes de l'1 al 13 (101 = 10 + 1; si un 0 no s'hi pot enganxar, va sol). */
export function levelTiles(level: number): number[] {
  const s = String(level);
  const best: (number[] | null)[] = Array(s.length + 1).fill(null);
  best[0] = [];
  const score = (a: number[]) => a.length + a.filter((v) => v === 0).length * 10;
  for (let i = 0; i < s.length; i++) {
    const from = best[i];
    if (!from) continue;
    for (const len of [1, 2]) {
      const part = s.slice(i, i + len);
      if (part.length !== len) continue;
      const v = Number(part);
      if (part[0] === '0' ? len !== 1 : v < 1 || v > 13) continue;
      const next = [...from, v];
      if (!best[i + len] || score(next) < score(best[i + len]!)) best[i + len] = next;
    }
  }
  return best[s.length] ?? [level];
}

/** L'arc de la sortida: l'amplada (en unitats del món) i on toca a terra (sota l'inici de la trena). */
const ARC_W = 190;
const ARC_BASE = SPACING * 0.75;

const TILE_COLORS: readonly TileColor[] = ['red', 'blue', 'orange', 'black'];
/** El color de cada fitxa del número (i el seu símbol): un dels quatre del Remigi, segons el valor. */
export const tileColor = (value: number): TileColor => TILE_COLORS[(Math.max(1, value) - 1) % TILE_COLORS.length]!;

function NodeTiles({ level }: { level: number }) {
  const tiles = levelTiles(level);
  return (
    <span className="rc-cami-fitxes" aria-hidden="true">
      {tiles.map((v, i) => (
        <span key={i} className={`rc-fitxa rc-${tileColor(v)}${v >= 10 ? ' rc-cami-ample' : ''}`} style={{ '--gir': `${tiles.length === 1 ? -4 : i % 2 ? 6 : -6}deg` } as React.CSSProperties}>
          <span className="rc-num">{v}</span>
          <ColorShape color={tileColor(v)} />
        </span>
      ))}
    </span>
  );
}

function Estrelles({ stars, pop }: { stars: number; pop: boolean }) {
  return (
    <span className={pop ? 'rc-cami-estrelles rc-pop' : 'rc-cami-estrelles'} aria-hidden="true">
      {[0, 1, 2].map((i) => (
        <span key={i} className={i < stars ? 'plena' : undefined} style={{ '--i': i } as React.CSSProperties}>
          ★
        </span>
      ))}
    </span>
  );
}

/**
 * L'arc de triomf de la sortida: pedra clara amb columnes, cornisa daurada,
 * banderes a dalt i la línia de sortida a quadres. La trena del camí neix a
 * dins de l'arc i en surt per dalt. Per Nadal, una garlanda amb llums.
 */
function ArcSortida({ christmas }: { christmas: boolean }) {
  return (
    <svg className="rc-arc-svg" viewBox="0 0 200 190" aria-hidden="true">
      <defs>
        <linearGradient id="rc-arc-pedra" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#e7dcc7" />
          <stop offset="0.5" stopColor="#fbf4e4" />
          <stop offset="1" stopColor="#d6c6a6" />
        </linearGradient>
        <linearGradient id="rc-arc-or" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fde68a" />
          <stop offset="1" stopColor="#d97706" />
        </linearGradient>
        <linearGradient id="rc-arc-dins" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#1e293b" stopOpacity="0.55" />
          <stop offset="1" stopColor="#1e293b" stopOpacity="0.15" />
        </linearGradient>
        <pattern id="rc-arc-quadres" width="10" height="10" patternUnits="userSpaceOnUse">
          <rect width="10" height="10" fill="#fff" />
          <rect width="5" height="5" fill="#111827" />
          <rect x="5" y="5" width="5" height="5" fill="#111827" />
        </pattern>
      </defs>
      {/* Les banderes, cap enfora. */}
      <path d="M22 40V6M178 40V6" stroke="#78350f" strokeWidth="2.2" strokeLinecap="round" />
      <path className="rc-arc-bandera" d="M21 7c-8-3-14 4-22 1v12c8 3 14-4 22-1Z" fill="#e11d48" />
      <path className="rc-arc-bandera rc-arc-bandera-b" d="M179 7c8-3 14 4 22 1v12c-8 3-14-4-22-1Z" fill="#2563eb" />
      <circle cx="22" cy="5" r="2.4" fill="url(#rc-arc-or)" />
      <circle cx="178" cy="5" r="2.4" fill="url(#rc-arc-or)" />
      {/* L'àtic, amb la cornisa daurada. */}
      <rect x="4" y="38" width="192" height="30" rx="3" fill="url(#rc-arc-pedra)" stroke="#a8916a" strokeWidth="1.5" />
      <rect x="0" y="64" width="200" height="8" rx="2" fill="url(#rc-arc-or)" stroke="#92400e" strokeWidth="1" />
      <rect x="2" y="34" width="196" height="6" rx="2" fill="url(#rc-arc-or)" stroke="#92400e" strokeWidth="1" />
      {/* El cos de l'arc, amb l'obertura. */}
      <path
        d="M10 72h180v108h-48v-58a42 42 0 0 0-84 0v58H10Z"
        fill="url(#rc-arc-pedra)"
        stroke="#a8916a"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path d="M58 180v-58a42 42 0 0 1 84 0v58Z" fill="url(#rc-arc-dins)" />
      {/* La clau de l'arc i les dovelles. */}
      <path d="M93 78h14l-3 10h-8Z" fill="url(#rc-arc-or)" stroke="#92400e" strokeWidth="1" />
      <path d="M62 102l-7-4M70 90l-5-6M138 102l7-4M130 90l5-6M84 82l-2-7M116 82l2-7" stroke="#bda57d" strokeWidth="1.6" strokeLinecap="round" />
      {/* Les columnes. */}
      {[18, 38, 150, 170].map((x) => (
        <g key={x}>
          <rect x={x - 5} y="80" width="10" height="94" rx="2" fill="#fffaf0" stroke="#bda57d" strokeWidth="1" />
          <path d={`M${x - 2} 84v86M${x + 2} 84v86`} stroke="#e5d8bd" strokeWidth="1" />
          <rect x={x - 7} y="76" width="14" height="5" rx="1" fill="url(#rc-arc-or)" />
          <rect x={x - 7} y="172" width="14" height="6" rx="1" fill="#cbb892" />
        </g>
      ))}
      {/* La línia de sortida, a quadres. */}
      <path d="M58 172h84v10H58Z" fill="url(#rc-arc-quadres)" stroke="#111827" strokeWidth="1" />
      {christmas && (
        <g className="rc-arc-garlanda">
          <path d="M14 74c20 14 40 14 60 4s40-10 52 0 40 10 60-4" fill="none" stroke="#166534" strokeWidth="6" strokeLinecap="round" />
          <path d="M14 74c20 14 40 14 60 4s40-10 52 0 40 10 60-4" fill="none" stroke="#22c55e" strokeWidth="2" strokeDasharray="3 5" strokeLinecap="round" />
          {[
            [24, 81, '#ef4444'],
            [44, 85, '#facc15'],
            [64, 82, '#3b82f6'],
            [86, 76, '#ef4444'],
            [114, 76, '#facc15'],
            [136, 82, '#3b82f6'],
            [156, 85, '#ef4444'],
            [176, 81, '#facc15'],
          ].map(([x, y, c], i) => (
            <circle key={i} className="rc-arc-llum" cx={x as number} cy={y as number} r="2.8" fill={c as string} style={{ '--i': i } as React.CSSProperties} />
          ))}
        </g>
      )}
    </svg>
  );
}

/** «RemiCrack» amb lletres de llaminadura, blanques. */
export function RemiCrackLogo() {
  return (
    <h1 className="rc-logo" aria-label="RemiCrack">
      {[...'RemiCrack'].map((ch, i) => (
        <span key={i} aria-hidden="true" style={{ '--i': i } as React.CSSProperties}>
          {ch}
        </span>
      ))}
    </h1>
  );
}

interface Props {
  /** El nivell que toca jugar (els d'abans ja són fets). */
  current: number;
  /** Fins a quin nivell es pot jugar avui (n'entren 10 de nous cada dia). */
  open: number;
  /** Les ajudes que té el jugador. */
  helps: Helps;
  /** El regal del dia (el nom de l'ajuda), si se n'acaba de donar un. */
  gift: string | null;
  onGiftSeen(): void;
  /** Les estrelles de cada nivell fet. */
  stars: Record<number, number>;
  record?: number;
  /** El temps jugat i la ratxa (a la columna del camí, a la tauleta i l'ordinador). */
  marks?: Marks;
  /** Acabes de superar un nivell: les estrelles hi surten i el personatge camina fins al següent. */
  celebrate: { level: number; stars: number } | null;
  sound: boolean;
  onToggleSound(): void;
  /** La nadala de fons: si sona (per Nadal) o `null` fora de Nadal (no hi ha botó). */
  music?: boolean | null;
  onToggleMusic?(): void;
  /** Toca un element del camí: se n'explica el funcionament. */
  onElement?(id: ElementId): void;
  onPlay(level: number): void;
  /** Tornar a l'inici del Remigi. Sense: a l'app RemiCrack instal·lada no hi ha cap inici on tornar. */
  onHome?(): void;
  onLocked?(): void;
  /** Els cofres del camí ja oberts (pel tram) i què fer en tocar-ne un que es pot obrir. */
  openedChests?: ReadonlySet<number>;
  onChest?(chest: Chest): void;
  /** Per a les proves: una data fixa. */
  now?: Date;
  /** Mode lleuger (mòbils de gama baixa): menys capítols a la memòria. */
  light?: boolean;
}

/**
 * El camí dels nivells (`remicrack/cami.ts`): un mapa infinit que puja, amb
 * un terra nou cada 30 nivells, la trena que uneix els nivells, objectes al
 * costat del camí i la llum de l'hora del jugador. Només es pot jugar el
 * nivell que toca (i repetir els fets).
 */
export function RemiCrackMapa({ current, open, helps, gift, onGiftSeen, stars, record = 0, marks, celebrate, sound, onToggleSound, music = null, onToggleMusic, onElement, onPlay, onHome, onLocked, openedChests, onChest, now, light: lite = false }: Props) {
  const scroller = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(() => (typeof window === 'undefined' ? 400 : window.innerWidth));
  const [clock, setClock] = useState(() => now ?? new Date());
  // El personatge és al nivell que toca, o a l'últim obert si toca esperar a demà.
  const reach = Math.min(current, open);
  const [avatarAt, setAvatarAt] = useState(celebrate ? celebrate.level : reach);
  const [shake, setShake] = useState<number | null>(null);
  const [shakeChest, setShakeChest] = useState<number | null>(null);

  useEffect(() => {
    const onResize = () => setWidth(window.innerWidth);
    window.addEventListener('resize', onResize);
    const tick = setInterval(() => setClock(now ?? new Date()), 60_000);
    return () => {
      window.removeEventListener('resize', onResize);
      clearInterval(tick);
    };
  }, [now]);

  // El regal del dia es mostra uns segons.
  useEffect(() => {
    if (!gift) return;
    const t = setTimeout(onGiftSeen, 4500);
    return () => clearTimeout(t);
  }, [gift, onGiftSeen]);

  // Després de superar un nivell: el personatge camina fins al nivell nou.
  useEffect(() => {
    if (!celebrate) return;
    const t = setTimeout(() => setAvatarAt(reach), 900);
    return () => clearTimeout(t);
  }, [celebrate, reach]);

  const christmas = isChristmas(clock);
  const light = lightAt(clock.getHours() + clock.getMinutes() / 60);

  // L'escala: al mòbil es veu la franja del mig; a l'ordinador, més terra als costats.
  const cw = Math.min(width, 1400);
  let scale = Math.max(1, Math.min(1.4, cw / 360));
  let vw = cw / scale;
  if (vw > WORLD_W) {
    vw = WORLD_W;
    scale = cw / vw;
  }
  const x0 = MID - vw / 2;

  const here = chapterOf(current);
  /*
   * El mapa arriba sempre fins a la sortida (es pot baixar fins al nivell 1)
   * i, per dalt, fins a un o dos capítols més enllà del que toca. Però només
   * es dibuixen els capítols del voltant del que es mira (`view`, segons on
   * és el mapa): en mode lleuger, el del mig i els dos del costat; si no, tres
   * per sota i dos per sobre. Així hi ha poca memòria i poc SVG encara que el
   * camí sigui llarg.
   */
  const [view, setView] = useState(here);
  const last = here + (lite ? 1 : 2);
  const first = Math.max(1, Math.min(view, last) - (lite ? 1 : 3));
  const drawLast = Math.min(last, Math.max(view, 1) + (lite ? 1 : 2));
  const fog = SPACING * 1.6;
  const top = chapterBounds(last).top - fog;
  const bottom = chapterBounds(1).bottom;
  const px = (x: number) => (x - x0) * scale;
  const py = (y: number) => (y - top) * scale;

  /* Els capítols que continuen a la vista no es tornen a dibuixar; els que en surten s'obliden. */
  const drawn = useRef(new Map<string, ReturnType<typeof chapterMap>>());
  const chapters = useMemo(() => {
    const list = [];
    const keep = new Map<string, ReturnType<typeof chapterMap>>();
    for (let c = drawLast; c >= first; c--) {
      const k = `${c}|${christmas}|${lite}`;
      const m = drawn.current.get(k) ?? chapterMap(c, christmas);
      keep.set(k, m);
      list.push(m);
    }
    drawn.current = keep;
    return list;
    // `lite`: en passar a lleuger, els capítols es tornen a dibuixar amb menys decoració.
  }, [first, drawLast, christmas, lite]);

  /* En moure el mapa, quin capítol queda al mig de la pantalla (un cop per fotograma). */
  const viewFrame = useRef(0);
  const onScroll = () => {
    if (viewFrame.current) return;
    viewFrame.current = requestAnimationFrame(() => {
      viewFrame.current = 0;
      const el = scroller.current;
      if (!el) return;
      const y = top + (el.scrollTop + el.clientHeight / 2) / scale;
      const chapter = Math.min(last, chapterOf(Math.round(-y / SPACING)));
      setView((v) => (v === chapter ? v : chapter));
    });
  };
  useEffect(() => () => cancelAnimationFrame(viewFrame.current), []);
  const ropes = useMemo(() => chapters.map((m) => chapterRope(m.chapter, current, christmas)), [chapters, current, christmas]);

  // Si el mapa passa a lleuger mentre és obert (els fotogrames anaven lents), es treuen capítols de dalt:
  // el que es veia no ha de saltar.
  const lastTop = useRef(top);
  useLayoutEffect(() => {
    const el = scroller.current;
    if (el && lastTop.current !== top) el.scrollTop += (lastTop.current - top) * scale;
    lastTop.current = top;
  }, [top, scale]);

  // En obrir, el nivell que toca queda a la vista (una mica per sota del mig).
  useLayoutEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const target = celebrate ? celebrate.level : reach;
    el.scrollTop = py(nodePos(target).y) - el.clientHeight * 0.58;
    // Només en obrir el mapa.
  }, []);

  const levels: number[] = [];
  for (let l = (first - 1) * CHAPTER_LENGTH + 1; l <= drawLast * CHAPTER_LENGTH; l++) levels.push(l);
  const avatar = nodePos(avatarAt);
  const totalStars = useMemo(() => Object.values(stars).reduce((sum, n) => sum + n, 0), [stars]);
  // La tanca dels nivells que encara no s'han obert: entre l'últim obert i el següent.
  const gateY = (nodePos(open).y + nodePos(open + 1).y) / 2;
  const gateShown = open < last * CHAPTER_LENGTH;
  const waiting = current > open;
  const midnight = new Date(clock);
  midnight.setHours(24, 0, 0, 0);
  const minutes = Math.max(1, Math.ceil((midnight.getTime() - clock.getTime()) / 60_000));
  const untilMidnight = minutes >= 60 ? `${Math.floor(minutes / 60)} h ${minutes % 60} min` : `${minutes} min`;
  const tileSize = Math.round(30 * Math.min(scale, 1.25));

  const tap = (level: number) => {
    if (level > current || level > open) {
      setShake(level);
      onLocked?.();
      setTimeout(() => setShake(null), 500);
      return;
    }
    onPlay(level);
  };

  return (
    <div className="rc-mapa" data-nadal={christmas ? '' : undefined} data-llum={light.name}>
      <div className="rc-mapa-scroll" ref={scroller} onScroll={onScroll}>
        <div className="rc-mapa-mon" style={{ width: cw, height: (bottom - top) * scale, '--rc-cel': `${tileSize}px`, '--rc-nit': light.night.toFixed(2) } as React.CSSProperties}>
          {/* El terra i els objectes de cada capítol. */}
          {chapters.map((m) => (
            <svg
              key={`g${m.chapter}`}
              className="rc-mapa-terra"
              style={{ top: py(m.top), height: (m.bottom - m.top) * scale }}
              width={cw}
              viewBox={`${x0} ${m.top} ${vw} ${m.bottom - m.top}`}
              preserveAspectRatio="none"
              aria-hidden="true"
              dangerouslySetInnerHTML={{ __html: m.ground }}
            />
          ))}
          {/* Més enllà, boira: el camí continua. */}
          <div className="rc-mapa-boira" style={{ height: fog * scale * 1.4 }} aria-hidden="true">
            <span>El camí continua…</span>
          </div>
          {/* La llum de l'hora. */}
          <div className="rc-mapa-llum" style={{ background: light.tint, opacity: light.amount }} aria-hidden="true" />
          {/* La trena i els llums (a sobre de la llum, perquè es vegin sempre). */}
          {chapters.map((m, i) => (
            <svg
              key={`r${m.chapter}`}
              className="rc-mapa-trena"
              style={{ top: py(m.top), height: (m.bottom - m.top) * scale }}
              width={cw}
              viewBox={`${x0} ${m.top} ${vw} ${m.bottom - m.top}`}
              preserveAspectRatio="none"
              aria-hidden="true"
              dangerouslySetInnerHTML={{ __html: `<defs>${glowDefs(m.chapter)}</defs><g class="rc-mapa-llums">${m.lights}</g>${ropes[i]}` }}
            />
          ))}
          {/* Els rètols de capítol i de terra nova. */}
          {chapters.map((m) => {
            const lv = (m.chapter - 1) * CHAPTER_LENGTH + 1;
            const p = nodePos(lv);
            // El del capítol 1, a sota de l'arc de la sortida (que és on hi hauria el rètol).
            const left = m.chapter === 1 ? px(MID) - 75 * Math.min(scale, 1.2) : p.x > MID ? px(p.x) - 150 * Math.min(scale, 1.2) : px(p.x) + 50 * Math.min(scale, 1.2);
            const at = m.chapter === 1 ? py(ARC_BASE) + 14 : py(p.y) + 18;
            return (
              <div key={`t${m.chapter}`} className={m.newLand || m.chapter === 1 ? 'rc-mapa-retol rc-terra-nova' : 'rc-mapa-retol'} style={{ left, top: at }}>
                <small>Capítol {m.chapter}</small>
                {(m.newLand || m.chapter === 1) && <strong>{m.land.name}</strong>}
              </div>
            );
          })}
          {/* La sortida. */}
          {first === 1 && (
            <>
              {/* L'arc de triomf: la trena neix a dins i en surt per dalt. */}
              <div className="rc-mapa-arc" style={{ left: px(MID), top: py(ARC_BASE), width: ARC_W * scale, height: ARC_W * 0.95 * scale }}>
                <ArcSortida christmas={christmas} />
              </div>
              <div className="rc-mapa-sortida" style={{ left: px(MID), top: py(ARC_BASE - ARC_W * 0.95 * 0.71) }}>
                {christmas ? 'Sortida · Bon Nadal!' : 'Sortida'}
              </div>
            </>
          )}
          {/* Els nivells. */}
          {levels.map((l) => {
            const p = nodePos(l);
            const state = l < current ? 'fet' : l > open ? 'aviat' : l === current ? 'ara' : 'tancat';
            const got = stars[l] ?? 0;
            const days = Math.ceil((l - open) / LEVELS_PER_DAY);
            const label =
              state === 'fet'
                ? `Nivell ${l}, superat${got ? `, ${got} ${got === 1 ? 'estrella' : 'estrelles'}` : ''}`
                : state === 'ara'
                  ? `Nivell ${l}, el que toca`
                  : state === 'aviat'
                    ? `Nivell ${l}, s’obre ${days === 1 ? 'demà' : `d’aquí a ${days} dies`}`
                    : `Nivell ${l}, tancat`;
            return (
              <button
                key={l}
                type="button"
                className={`rc-node rc-node-${state}${shake === l ? ' rc-tremola' : ''}`}
                style={{ left: px(p.x), top: py(p.y) }}
                aria-label={label}
                aria-current={state === 'ara' ? 'step' : undefined}
                onClick={() => tap(l)}
              >
                {state === 'fet' && <Estrelles stars={got} pop={celebrate?.level === l} />}
                <NodeTiles level={l} />
                {(state === 'tancat' || state === 'aviat') && <span className="rc-node-cadenat" aria-hidden="true" />}
              </button>
            );
          })}
          {/* Els elements nous: al nivell on surten per primera vegada; en tocar-los, s'explica com funcionen. */}
          {levels.map((l) => {
            const ids = debutsAt(l, clock);
            if (!ids.length) return null;
            const p = nodePos(l);
            const side = p.x > MID ? -1 : 1;
            return (
              <div
                key={`e${l}`}
                className={side < 0 ? 'rc-mapa-elements rc-a-esquerra' : 'rc-mapa-elements'}
                // Al primer nivell del capítol, el rètol és a sota: els elements van una mica més amunt.
                style={{ left: px(p.x) + side * 40 * Math.min(scale, 1.25), top: py(p.y) - ((l - 1) % CHAPTER_LENGTH === 0 ? 34 * Math.min(scale, 1.25) : 0) }}
              >
                {ids.map((id) => (
                  <button key={id} type="button" className={`rc-mapa-element rc-grup-${ELEMENTS[id].group}`} aria-label={`${ELEMENTS[id].name}: com funciona`} onClick={() => onElement?.(id)}>
                    <ElementSample id={id} />
                    <span className="rc-mapa-element-nom">{ELEMENTS[id].name}</span>
                  </button>
                ))}
              </div>
            );
          })}
          {/* Els cofres: un cada 5 nivells, entre dos nivells; s'obren un cop superat el d'abans, només una vegada. */}
          {chestsBetween(levels[0]!, levels[levels.length - 1]!).map((chest) => {
            const a = nodePos(chest.after);
            const b = nodePos(chest.after + 1);
            const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
            // Al costat del camí, cap al mig del mapa (sempre a la vista); si allà hi ha els elements nous d'un dels
            // dos nivells, a l'altre costat. Mai fora de la pantalla.
            const inward = mid.x > MID ? -1 : 1;
            const crowded = debutsAt(chest.after, clock).length > 0 || debutsAt(chest.after + 1, clock).length > 0;
            const x = Math.min(x0 + vw - 40, Math.max(x0 + 40, mid.x + (crowded ? -inward : inward) * 62));
            const used = openedChests?.has(chest.block) ?? false;
            const reached = chestReached(chest, current);
            const stateClass = used ? 'rc-cofre-usat' : reached ? 'rc-cofre-ple' : 'rc-cofre-tancat';
            const name = CHEST_NAMES[chest.style];
            return (
              <button
                key={`c${chest.block}`}
                type="button"
                className={`rc-mapa-cofre ${stateClass}${shakeChest === chest.block ? ' rc-tremola' : ''}`}
                data-cofre={chest.style}
                style={{ left: px(x), top: py(mid.y), width: 58 * Math.min(scale, 1.25) }}
                aria-label={used ? `${name}, ja obert` : reached ? `${name}: obre’l` : `${name}, s’obre en superar el nivell ${chest.after}`}
                aria-disabled={used || undefined}
                onClick={() => {
                  if (used) return;
                  if (!reached) {
                    setShakeChest(chest.block);
                    onLocked?.();
                    setTimeout(() => setShakeChest(null), 500);
                    return;
                  }
                  onChest?.(chest);
                }}
              >
                <CofreArt chest={chest} id={`cami-${chest.block}`} />
              </button>
            );
          })}
          {/* Els nivells de demà: una tanca i el camí enboirat. */}
          {gateShown && (
            <>
              <div className="rc-mapa-dema" style={{ height: Math.max(0, py(gateY)) }} aria-hidden="true" />
              <div className="rc-mapa-tanca" style={{ top: py(gateY) }}>
                <strong>Demà, {LEVELS_PER_DAY} nivells nous</strong>
                <small>S’obren d’aquí a {untilMidnight}</small>
              </div>
            </>
          )}
          {/* El jugador. */}
          <div className="rc-mapa-jo" style={{ left: px(avatar.x), top: py(avatar.y) }}>
            <button type="button" className="rc-mapa-jo-boto" aria-label={`Juga des del personatge: nivell ${reach}`} onClick={() => tap(reach)}>
              <span className="rc-mapa-jo-cara" aria-hidden="true">{christmas && <i className="rc-barret" />}</span>
            </button>
          </div>
        </div>
      </div>

      <header className="rc-mapa-cap">
        <div className="rc-mapa-esquerra">
          <div className="rc-mapa-botons">
            {onHome && (
              <button type="button" className="rc-boto-rodo" aria-label="Inici" onClick={onHome}>
                <BackIcon />
              </button>
            )}
            <button type="button" className="rc-boto-rodo rc-so" aria-label="Efectes sonors" aria-pressed={sound} onClick={onToggleSound}>
              <SpeakerIcon off={!sound} />
            </button>
            {music !== null && (
              <button type="button" className="rc-boto-rodo rc-so" aria-label="Música de Nadal" aria-pressed={music} onClick={onToggleMusic}>
                <MusicIcon off={!music} />
              </button>
            )}
          </div>
          <div className="rc-mapa-inventari" role="group" aria-label="Progrés i ajudes acumulades">
            <p className="rc-mapa-ajudes">
              {PRIZE_IDS.map((id) => (
                <span key={id} className="rc-mapa-ajuda" data-ajuda={id} aria-label={`${HELP_INFO[id].name}: ${helps[id]}`} title={HELP_INFO[id].name}>
                  <RemiCrackHelpIcon id={id} />
                  <b>{helps[id]}</b>
                </span>
              ))}
            </p>
            <p className="rc-mapa-marques">
              <span aria-label={`${totalStars} estrelles acumulades`}><i aria-hidden="true">★</i> {totalStars}</span>
              <span>Rècord <b>{record.toLocaleString('ca')}</b></span>
            </p>
          </div>
        </div>
        <div className="rc-mapa-dreta">
          <RemiCrackLogo />
          <div className="rc-mapa-dreta-botons">
            {/* Compartir el repte: el logo, «Comença el teu camí» i els 5 nivells de cada dia. */}
            <RemiCrackComparteix />
            <RemiCrackInstal />
          </div>
        </div>
      </header>

      {/* A la tauleta i l'ordinador (CSS): les ajudes i les marques, en dues columnes als costats del camí. */}
      <Torres helps={helps} current={current} stars={totalStars} record={record} marks={marks} clock={clock} />

      {gift && (
        <button type="button" className="rc-mapa-regal" onClick={onGiftSeen}>
          <GiftIcon />
          <span>
            <strong>Regal del dia</strong>
            {gift}
          </span>
        </button>
      )}

      <footer className="rc-mapa-peu">
        <p className="rc-mapa-on">
          Capítol {here} · {chapterMap(here, christmas).land.name}
          {christmas ? ' · Nadal' : ''}
        </p>
        {waiting ? (
          <button type="button" className="rc-boto-gran rc-mapa-juga rc-mapa-espera" disabled>
            Torna demà: {LEVELS_PER_DAY} nivells nous
          </button>
        ) : (
          <button type="button" className="rc-boto-gran rc-mapa-juga" onClick={() => onPlay(current)}>
            Juga el nivell {current}
          </button>
        )}
      </footer>
    </div>
  );
}

const TORRE_COLORS = ['blau', 'or', 'vermell', 'verd', 'lila'] as const;

/**
 * Les dues columnes dels costats del camí (només a la tauleta i l'ordinador;
 * al mòbil hi ha el quadre petit de dalt). A l'esquerra, les ajudes en
 * cercles de colors i el regal de demà; a la dreta, el camí: nivell i
 * capítol, estrelles, rècord, temps jugat i ratxa, com les fitxes de colors.
 */
function Torres({ helps, current, stars, record, marks, clock }: { helps: Helps; current: number; stars: number; record: number; marks?: Marks; clock: Date }) {
  const tomorrow = new Date(clock.getFullYear(), clock.getMonth(), clock.getDate() + 1);
  const gift = HELP_INFO[giftOf(dayKey(tomorrow))].name;
  const maxStars = 3 * Math.max(0, current - 1);
  const streak = marks?.streak ?? 0;
  const items: { label: string; value: React.ReactNode; icon?: React.ReactNode; extra?: string }[] = [
    { label: 'Nivell', value: <>{current} <i>· cap. {chapterOf(current)}</i></> },
    { label: 'Estrelles', value: <>★ {stars}{maxStars > 0 && <i> / {maxStars}</i>}</> },
    { label: 'Rècord', value: record.toLocaleString('ca'), icon: <TrophyIcon /> },
    { label: 'Temps jugat', value: formatPlayTime(marks?.time ?? 0), icon: <ClockIcon /> },
    {
      label: 'Ratxa',
      value: <>{streak} <i>{streak === 1 ? 'victòria' : 'victòries'}</i></>,
      icon: <FlameIcon />,
      extra: marks && marks.best > streak ? `Millor: ${marks.best}` : undefined,
    },
  ];
  return (
    <>
      <aside className="rc-torre rc-torre-ajudes" aria-label="Les teves ajudes">
        <h2>Les teves ajudes</h2>
        <ul>
          {PRIZE_IDS.map((id) => (
            <li key={id} className="rc-torre-ajuda" data-ajuda={id} data-buida={helps[id] === 0 ? '' : undefined}>
              <span className="rc-torre-cercle">
                <RemiCrackHelpIcon id={id} />
                <b aria-label={`${helps[id]}`}>{helps[id]}</b>
              </span>
              <span className="rc-torre-nom">{HELP_INFO[id].name}</span>
            </li>
          ))}
        </ul>
        <p className="rc-torre-regal">
          <GiftIcon />
          <span>
            <small>Regal de demà</small>
            <strong>{gift}</strong>
          </span>
        </p>
      </aside>
      <aside className="rc-torre rc-torre-cami" aria-label="El teu camí">
        <h2>El teu camí</h2>
        <dl>
          {items.map((item, i) => (
            <div key={item.label} className="rc-torre-dau" data-color={TORRE_COLORS[i]}>
              {item.icon}
              <dt>{item.label}</dt>
              <dd>{item.value}</dd>
              {item.extra && <dd className="rc-torre-extra">{item.extra}</dd>}
            </div>
          ))}
        </dl>
      </aside>
    </>
  );
}

function TrophyIcon() {
  return (
    <svg className="rc-torre-icona" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
      <path d="M7 4h10v5a5 5 0 0 1-10 0z" />
      <path d="M7 6H4a3 3 0 0 0 3 4m10-4h3a3 3 0 0 1-3 4M12 14v4m-4 3h8" />
    </svg>
  );
}

function ClockIcon() {
  return (
    <svg className="rc-torre-icona" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </svg>
  );
}

function FlameIcon() {
  return (
    <svg className="rc-torre-icona" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 2c1 4 6 6 6 12a6 6 0 0 1-12 0c0-3 2-5 3-6 0 2 1 3 2 3 0-4-1-6 1-9z" />
    </svg>
  );
}
