import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { TileColor } from '@remigi/core';
import { ColorShape } from '../components/TileView';
import { BackIcon, GiftIcon, MusicIcon, SpeakerIcon } from '../components/icons';
import { DausIcon, HELP_INFO, RemiCrackAjudaInfo, RemiCrackHelpIcon, SupercrackIcon } from './RemiCrackAjudes';
import { ELEMENTS, debutsAt, seasonInfo, seasonOf, type ElementId } from '../remicrack/elements';
import { festaOf } from '../remicrack/festes';
import { mesDeLaData } from '../remicrack/rebost';
import { quinzenaFets, quinzenaPortal } from '../remicrack/quinzena';
import { chapterName } from '../remicrack/nivells';
import { ElementSample } from './RemiCrackPeces';
import { RemiCrackInstal } from './RemiCrackInstal';
import { RemiCrackSol } from './RemiCrackSol';
import { INTRO_KEY } from '../remicrack/desat';
import { fragments, type Album } from '../remicrack/selfies';
import { Selfie } from './RemiCrackSelfie';
import { RemiCrackAlbum } from './RemiCrackAlbum';
import { lightHours } from '../remicrack/sol';
import { RemiCrackComparteix } from './RemiCrackComparteix';
import { CofreArt } from './RemiCrackCofre';
import { CHEST_NAMES, chestReached, chestsBetween, type Chest } from '../remicrack/cofres';
import { PRIZE_IDS, LEVELS_PER_DAY, type PrizeId, dayKey, formatPlayTime, giftOf, readAvatar, saveAvatar, type Helps, type Marks, type RemiColor } from '../remicrack/desat';
import { REMI_INFO, RemiCrackAvatar, RemiFitxa } from './RemiCrackAvatar';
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
  pathXAt,
} from '../remicrack/cami';
import { CHAPTER_LENGTH, SUPERCRACK, generatorVersionAt, veryHardNumbers } from '../remicrack/nivells';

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

/** L'arc de la sortida: l'amplada (en unitats del món) i on toca a terra (sota l'inici del camí de fitxes). */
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

/** Els colors de les fitxes de l'arc (vermell, blau, groc i negre, com les del joc). */
const ARC_COLORS = [
  ['#fb7185', '#e11d48', '#9f1239'],
  ['#60a5fa', '#2563eb', '#1e3a8a'],
  ['#fde047', '#f59e0b', '#a16207'],
  ['#71717a', '#27272a', '#09090b'],
] as const;

/** Una fitxa de l'arc: el cos del seu color amb relleu i el número blanc (1–3). */
function ArcFitxa({ x, y, w, h, color, value, rotate = 0 }: { x: number; y: number; w: number; h: number; color: number; value: number; rotate?: number }) {
  const dark = ARC_COLORS[color % 4]![2];
  return (
    <g transform={`rotate(${rotate} ${x + w / 2} ${y + h / 2})`}>
      <rect x={x} y={y + 1.6} width={w} height={h} rx="3.2" fill={dark} />
      <rect x={x} y={y} width={w} height={h} rx="3.2" fill={`url(#rc-arc-f${color % 4})`} stroke={dark} strokeWidth="0.8" />
      <rect x={x + 2} y={y + 1.5} width={w - 4} height={h * 0.28} rx="2" fill="#fff" opacity="0.28" />
      <text x={x + w / 2} y={y + h * 0.72} textAnchor="middle" fontSize={h * 0.62} fontWeight="900" fill="#fff" stroke={dark} strokeWidth="0.6" paintOrder="stroke">
        {value}
      </text>
      <circle cx={x + w - 3.4} cy={y + 3.4} r="1.3" fill="#fff" opacity="0.85" />
    </g>
  );
}

/** Una espurna de quatre puntes. */
const espurna = (x: number, y: number, r: number) =>
  `M${x} ${y - r}Q${x + r * 0.18} ${y - r * 0.18} ${x + r} ${y}Q${x + r * 0.18} ${y + r * 0.18} ${x} ${y + r}Q${x - r * 0.18} ${y + r * 0.18} ${x - r} ${y}Q${x - r * 0.18} ${y - r * 0.18} ${x} ${y - r}Z`;

/**
 * L'arc de la sortida, fantàstic com el bàner del RemiCrack: un sol de raigs
 * lila que gira al darrere, dues torres de fitxes de colors apilades (1, 2 i
 * 3), l'arc fet de fitxes amb el comodí a la clau, daus a dalt de les torres,
 * un portal de llum lila on neix el camí de fitxes, espurnes que parpellegen
 * i la línia de sortida a quadres. Per Nadal, una garlanda amb llums.
 */
function ArcSortida({ christmas }: { christmas: boolean }) {
  // L'arc de fitxes: set dovelles en semicercle al voltant de l'obertura (centre 100,122).
  const dovelles = Array.from({ length: 8 }, (_, i) => {
    const a = Math.PI - (i + 0.5) * (Math.PI / 8);
    return { x: 100 + Math.cos(a) * 53, y: 122 - Math.sin(a) * 53, rot: 90 - (a * 180) / Math.PI, i };
  }).filter((d) => Math.abs(d.x - 100) > 12);
  const torre = (x0: number, side: number) =>
    Array.from({ length: 6 }, (_, k) => (
      <ArcFitxa
        key={`${side}-${k}`}
        x={x0 + (k % 2 ? 1.5 : -1.5) * side}
        y={160 - k * 17.5}
        w={36}
        h={17}
        color={(k + side + 4) % 4}
        value={((k + (side > 0 ? 1 : 0)) % 3) + 1}
      />
    ));
  return (
    <svg className="rc-arc-svg" viewBox="0 0 200 190" aria-hidden="true">
      <defs>
        {ARC_COLORS.map(([light, mid, dark], i) => (
          <linearGradient key={i} id={`rc-arc-f${i}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={light} />
            <stop offset="0.55" stopColor={mid} />
            <stop offset="1" stopColor={dark} />
          </linearGradient>
        ))}
        <radialGradient id="rc-arc-halo" cx="0.5" cy="0.55" r="0.55">
          <stop offset="0" stopColor="#f0abfc" stopOpacity="0.9" />
          <stop offset="0.45" stopColor="#a855f7" stopOpacity="0.55" />
          <stop offset="1" stopColor="#6d28d9" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="rc-arc-portal" cx="0.5" cy="0.62" r="0.65">
          <stop offset="0" stopColor="#fdf4ff" stopOpacity="0.85" />
          <stop offset="0.35" stopColor="#e879f9" stopOpacity="0.55" />
          <stop offset="0.75" stopColor="#7c3aed" stopOpacity="0.45" />
          <stop offset="1" stopColor="#4c1d95" stopOpacity="0.6" />
        </radialGradient>
        <linearGradient id="rc-arc-or" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fef08a" />
          <stop offset="1" stopColor="#d97706" />
        </linearGradient>
        <linearGradient id="rc-arc-comodi" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f43f5e" />
          <stop offset="0.35" stopColor="#f59e0b" />
          <stop offset="0.65" stopColor="#22c55e" />
          <stop offset="1" stopColor="#3b82f6" />
        </linearGradient>
        <pattern id="rc-arc-quadres" width="10" height="10" patternUnits="userSpaceOnUse">
          <rect width="10" height="10" fill="#fff" />
          <rect width="5" height="5" fill="#111827" />
          <rect x="5" y="5" width="5" height="5" fill="#111827" />
        </pattern>
      </defs>
      {/* El sol de raigs lila que gira al darrere, com el del bàner. */}
      <circle cx="100" cy="100" r="98" fill="url(#rc-arc-halo)" />
      <g className="rc-arc-sol">
        {Array.from({ length: 16 }, (_, i) => (
          <path key={i} d="M100 100L93 -12L107 -12Z" fill="#f5d0fe" opacity="0.22" transform={`rotate(${i * 22.5} 100 100)`} />
        ))}
      </g>
      {/* El portal: el camí de fitxes hi neix. */}
      <path d="M58 180v-58a42 42 0 0 1 84 0v58Z" fill="url(#rc-arc-portal)" />
      <g className="rc-arc-remoli">
        <ellipse cx="100" cy="140" rx="30" ry="34" fill="none" stroke="#fdf4ff" strokeWidth="1.4" strokeDasharray="6 9" opacity="0.7" />
        <ellipse cx="100" cy="140" rx="18" ry="21" fill="none" stroke="#f0abfc" strokeWidth="1.2" strokeDasharray="4 7" opacity="0.8" />
      </g>
      {/* Les torres de fitxes apilades. */}
      {torre(12, -1)}
      {torre(152, 1)}
      {/* L'arc de fitxes, amb el comodí a la clau. */}
      {dovelles.map((d) => (
        <ArcFitxa key={d.i} x={d.x - 9} y={d.y - 12} w={18} h={24} color={d.i + 1} value={(d.i % 3) + 1} rotate={d.rot} />
      ))}
      <g>
        <rect x="87" y="56" width="26" height="32" rx="4" fill="#4c1d95" />
        <rect x="87" y="54" width="26" height="32" rx="4" fill="url(#rc-arc-comodi)" stroke="#fff" strokeWidth="1.6" />
        <path d={espurna(100, 70, 9)} fill="#fff" />
      </g>
      {/* Daus a dalt de les torres. */}
      {[
        [24, 63, -12],
        [176, 63, 14],
      ].map(([x, y, r]) => (
        <g key={x} transform={`rotate(${r} ${x} ${y})`}>
          <rect x={x - 10} y={y - 9} width="20" height="20" rx="4.5" fill="#c4b5fd" />
          <rect x={x - 10} y={y - 10} width="20" height="20" rx="4.5" fill="#fff" stroke="#7c3aed" strokeWidth="1.2" />
          {[
            [-5, -5],
            [5, -5],
            [0, 0],
            [-5, 5],
            [5, 5],
          ].map(([dx, dy], k) => (
            <circle key={k} cx={x + dx} cy={y + dy} r="1.8" fill="#6d28d9" />
          ))}
        </g>
      ))}
      {/* Espurnes que parpellegen. */}
      {[
        [8, 34, 4],
        [64, 44, 3],
        [138, 42, 3.5],
        [194, 46, 4],
        [4, 80, 3],
        [198, 96, 3.5],
        [72, 108, 2.5],
        [128, 112, 3],
        [100, 160, 3],
      ].map(([x, y, r], i) => (
        <path key={i} className="rc-arc-llum" d={espurna(x, y, r)} fill="#fff" style={{ '--i': i } as React.CSSProperties} />
      ))}
      {/* La línia de sortida, a quadres. */}
      <path d="M58 172h84v10H58Z" fill="url(#rc-arc-quadres)" stroke="#111827" strokeWidth="1" />
      {christmas && (
        <g className="rc-arc-garlanda">
          <path d="M40 66c14 10 28 12 40 4M120 70c12 8 26 6 40-4" fill="none" stroke="#166534" strokeWidth="5" strokeLinecap="round" />
          {[
            [46, 71, '#ef4444'],
            [60, 75, '#facc15'],
            [74, 73, '#3b82f6'],
            [126, 73, '#ef4444'],
            [140, 75, '#facc15'],
            [154, 71, '#3b82f6'],
          ].map(([x, y, c], i) => (
            <circle key={i} className="rc-arc-llum" cx={x as number} cy={y as number} r="2.6" fill={c as string} style={{ '--i': i } as React.CSSProperties} />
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
  /** Què sona (per al rètol del botó). */
  musicTitle?: string;
  onToggleMusic?(): void;
  /** Toca un element del camí: se n'explica el funcionament. */
  onElement?(id: ElementId): void;
  onLearn?(): void;
  onPlay(level: number): void;
  /** Els dos daus: un tauler a l'atzar (només quan ja no queden nivells oberts al camí). */
  onRandom?(): void;
  /** El portal del capítol de la quinzena (`quinzena.ts`, desactivat fins que s'activi). */
  onQuinzena?(chapter: number): void;
  /** Tornar a l'inici del Remigi. Sense: a l'app RemiCrack instal·lada no hi ha cap inici on tornar. */
  onHome?(): void;
  onLocked?(): void;
  /** Els cofres del camí ja oberts (pel tram) i què fer en tocar-ne un que es pot obrir. */
  chestOpen?: boolean;
  book?: Album;
  openedChests?: ReadonlySet<number>;
  onChest?(chest: Chest): void;
  /** Per a les proves: una data fixa. */
  now?: Date;
  /** Mode lleuger (mòbils de gama baixa): menys capítols a la memòria. */
  light?: boolean;
}

/**
 * El camí dels nivells (`remicrack/cami.ts`): un mapa infinit que puja, amb
 * un capítol cada 15 nivells, el camí de fitxes que uneix els nivells, objectes al
 * costat del camí i la llum de l'hora del jugador. Només es pot jugar el
 * nivell que toca (i repetir els fets).
 */
export function RemiCrackMapa({ current, open, helps, gift, onGiftSeen, stars, record = 0, marks, celebrate, sound, onToggleSound, music = null, musicTitle, onToggleMusic, onElement, onLearn, onPlay, onRandom, onQuinzena, onHome, onLocked, chestOpen, book = {}, openedChests = new Set<number>(), onChest, now, light: lite = false }: Props) {
  const scroller = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(() => (typeof window === 'undefined' ? 400 : window.innerWidth));
  const [clock, setClock] = useState(() => now ?? new Date());
  // L'ajuda que s'explica en un requadre (en tocar-la a la barra de dalt o a la columna de l'esquerra).
  const [helpInfo, setHelpInfo] = useState<PrizeId | null>(null);
  // L'àlbum de postals (obert, i quina postal) i la postal nova d'un capítol que s'acaba d'acabar.
  const [album, setAlbum] = useState<{ open: number | null } | null>(() =>
    celebrate && celebrate.level % CHAPTER_LENGTH === 0 && book[celebrate.level / CHAPTER_LENGTH]
      ? { open: celebrate.level / CHAPTER_LENGTH } : null);
  const [postal, setPostal] = useState<number | null>(() => (!album && celebrate && celebrate.level % CHAPTER_LENGTH === 0 ? celebrate.level / CHAPTER_LENGTH : null));
  const postcards = Object.values(book).filter(Boolean).length;
  const [intro, setIntro] = useState(() => {
    try { return !localStorage.getItem(INTRO_KEY); } catch { return false; }
  });
  const welcome = [1, 2, 3].filter(c => book[c]?.day === '');
  const dismiss = () => {
    setIntro(false);
    try { localStorage.setItem(INTRO_KEY, '1'); } catch { /* sense desat */ }
  };
  const lastBook = useRef(book);
  useEffect(() => {
    // Si l'últim fragment ve d'un cofre oblidat, esperem que el minijoc s'hagi tancat.
    if (chestOpen) return;
    const finished = Object.keys(book).map(Number).find(n => lastBook.current[n] === null && book[n]);
    if (finished) {
      setPostal(null);
      setAlbum({ open: finished });
    }
    lastBook.current = book;
  }, [book, chestOpen]);
  // El personatge és al nivell que toca, o a l'últim obert si toca esperar a demà.
  const reach = Math.min(current, open);
  const [avatarAt, setAvatarAt] = useState(celebrate ? celebrate.level : reach);
  const [shake, setShake] = useState<number | null>(null);
  const [shakeChest, setShakeChest] = useState<number | null>(null);
  // El Remi: el color triat i si la secció de l'avatar és oberta.
  const [remi, setRemi] = useState<RemiColor>(readAvatar);
  const [avatarOpen, setAvatarOpen] = useState(false);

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
  // Tots els capítols porten les peces del rebost fins al mes d'avui.
  const month = mesDeLaData(clock);
  // La llum segueix el sol de cada dia de l'any: l'alba quan surt, la nit (i els llums) quan es pon.
  const light = lightAt(lightHours(clock));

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
  // El capítol de la quinzena (desactivat fins que s'activi; vegeu `quinzena.ts`).
  const quinzena = onQuinzena ? quinzenaPortal(clock, current) : null;
  const [openQ, setOpenQ] = useState(false);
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
      const k = `${c}|${christmas}|${lite}|${month}`;
      const m = drawn.current.get(k) ?? chapterMap(c, christmas, month);
      keep.set(k, m);
      list.push(m);
    }
    drawn.current = keep;
    return list;
    // `lite`: en passar a lleuger, els capítols es tornen a dibuixar amb menys decoració.
  }, [first, drawLast, christmas, lite, month]);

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
  // Els nivells Supercrack del tros de camí que es dibuixa, amb els seus números (la forma del dia, com a la partida).
  const version = generatorVersionAt(clock);
  const supers = useMemo(() => {
    const map = new Map<number, number>();
    for (let l = (first - 1) * CHAPTER_LENGTH + 1; l <= drawLast * CHAPTER_LENGTH; l++) {
      const n = veryHardNumbers(l, version);
      if (n) map.set(l, n);
    }
    return map;
  }, [first, drawLast, version]);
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
          {/* El camí de fitxes i els llums (a sobre de la llum, perquè es vegin sempre). */}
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
          {/* Els rètols de capítol: el títol i, als de la història del Remi, la seva frase. */}
          {chapters.map((m) => {
            const lv = (m.chapter - 1) * CHAPTER_LENGTH + 1;
            const done = Math.max(0, Math.min(CHAPTER_LENGTH, current - lv));
            const p = nodePos(lv);
            // El del capítol 1, a sota de l'arc de la sortida (que és on hi hauria el rètol).
            // Al costat del nivell on hi ha més lloc; a l'esquerra, el rètol s'hi arrima per la seva vora dreta.
            const gap = 50 * Math.min(scale, 1.2);
            const roomLeft = px(p.x) - gap;
            const roomRight = cw - px(p.x) - gap;
            const toLeft = m.chapter !== 1 && roomLeft > roomRight;
            const left = m.chapter === 1 ? px(MID) - 75 * Math.min(scale, 1.2) : toLeft ? roomLeft : px(p.x) + gap;
            const room = m.chapter === 1 ? cw - left - 8 : (toLeft ? roomLeft : roomRight) - 8;
            const at = m.chapter === 1 ? py(ARC_BASE) + 14 : py(p.y) + 18;
            return (
              <div key={`t${m.chapter}`} data-terra={m.land.ground} className={['rc-mapa-retol rc-terra-nova', m.land.tale && 'rc-historia', toLeft && 'rc-retol-esquerra'].filter(Boolean).join(' ')} style={{ left, top: at, maxWidth: Math.max(130, room) }}>
                {m.chapter <= here && <button type="button" className="rc-retol-selfie" aria-label={'Mira la selfie del capítol ' + m.chapter}
                  onClick={() => { setPostal(null); setAlbum({ open: m.chapter }); }}>
                  <Selfie chapter={m.chapter} pixels={fragments(m.chapter, current, openedChests, book).pixels} color={book[m.chapter]?.color ?? remi} />
                </button>}
                <small>Capítol {m.chapter}</small>
                {done > 0 && <span className="rc-tram" role="progressbar" aria-label="Nivells superats del capítol"
                  aria-valuemin={0} aria-valuemax={CHAPTER_LENGTH} aria-valuenow={done}>
                  <i style={{ width: (100 * done / CHAPTER_LENGTH) + '%' }} />
                </span>}
                <strong>{m.land.name}</strong>
                {m.land.tale && <em>{m.land.tale}</em>}
              </div>
            );
          })}
          {/* La sortida. */}
          {first === 1 && (
            <>
              {/* L'arc de triomf: el camí de fitxes neix a dins i en surt per dalt. */}
              <div className="rc-mapa-arc" style={{ left: px(MID), top: py(ARC_BASE), width: ARC_W * scale, height: ARC_W * 0.95 * scale }}>
                <ArcSortida christmas={christmas} />
              </div>
              <div className="rc-mapa-sortida" style={{ left: px(MID), top: py(ARC_BASE - ARC_W * 0.95 * 0.82) }}>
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
            const sup = supers.get(l);
            return (
              <button
                key={l}
                type="button"
                className={`rc-node rc-node-${state}${shake === l ? ' rc-tremola' : ''}`}
                data-super={sup ? '' : undefined}
                style={{ left: px(p.x), top: py(p.y) }}
                aria-label={sup ? `${label}. ${SUPERCRACK}: fitxes de l’1 al ${sup}` : label}
                aria-current={state === 'ara' ? 'step' : undefined}
                onClick={() => tap(l)}
              >
                {state === 'fet' && <Estrelles stars={got} pop={celebrate?.level === l} />}
                <NodeTiles level={l} />
                {supers.get(l) && (
                  <span className="rc-node-super" aria-hidden="true">
                    <SupercrackIcon />
                    1–{supers.get(l)}
                  </span>
                )}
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
          {/* El capítol de la quinzena: un corriol surt del camí cap a un portal amb el paisatge del capítol. */}
          {quinzena && (() => {
            const from = nodePos(Math.max(1, current));
            // Un lloc lliure al costat del camí, a prop del nivell d'ara: lluny dels nivells, dels cofres i dels elements nous.
            // Al mòbil, un portal petit (amb l'indicador a dins) que es desplega en tocar-lo.
            const compact = vw < 480;
            const half = (compact ? 31 : 59) / Math.min(scale, 1.25);
            const tall = compact ? 34 : 75;
            const busy: { x0: number; x1: number; y0: number; y1: number }[] = [];
            for (const l of levels) {
              const p = nodePos(l);
              busy.push({ x0: p.x - 38, x1: p.x + 38, y0: p.y - 38, y1: p.y + 38 });
              const ids = debutsAt(l, clock).length;
              if (ids) {
                const side = p.x > MID ? -1 : 1;
                const a = p.x + side * 30;
                const b = p.x + side * (40 + (ids * 92) / Math.min(scale, 1.25));
                const up = (l - 1) % CHAPTER_LENGTH === 0 ? 34 : 0;
                busy.push({ x0: Math.min(a, b), x1: Math.max(a, b), y0: p.y - 48 - up, y1: p.y + 48 - up });
              }
            }
            const fits = (x: number, y: number) => busy.every((q) => x + half < q.x0 || x - half > q.x1 || y + tall < q.y0 || y - tall > q.y1);
            let to = { x: Math.min(x0 + vw - half, Math.max(x0 + half, from.x + (from.x > MID ? -1 : 1) * 150)), y: from.y - SPACING * 0.9 };
            search: for (const dy of compact ? [-0.6, -1, 0.4, -1.4, 0.8, -1.8, -2.2] : [-1.4, -1.8, -2.2, -0.6, -2.6, -1, -3, 0.4, -3.4]) {
              const y = from.y + dy * SPACING;
              const px0 = pathXAt(y);
              for (const side of px0 > MID ? [-1, 1] : [1, -1]) {
                const x = Math.min(x0 + vw - half, Math.max(x0 + half, px0 + side * 150));
                if (Math.abs(x - px0) > half + 30 && fits(x, y)) {
                  to = { x, y };
                  break search;
                }
              }
            }
            const lx = Math.min(px(from.x), px(to.x)) - 10;
            const ty = Math.min(py(from.y), py(to.y)) - 10;
            const w = Math.abs(px(to.x) - px(from.x)) + 20;
            const h = Math.abs(py(to.y) - py(from.y)) + 20;
            const a = { x: px(from.x) - lx, y: py(from.y) - ty };
            const b = { x: px(to.x) - lx, y: py(to.y) - ty };
            const d = `M${a.x} ${a.y} C${a.x + (b.x - a.x) * 0.15} ${a.y - h * 0.5} ${b.x - (b.x - a.x) * 0.4} ${b.y + h * 0.4} ${b.x} ${b.y}`;
            const done = quinzenaFets(quinzena);
            const m = chapterMap(quinzena, christmas, month);
            const cy = (m.top + m.bottom) / 2;
            return (
              <>
                <svg className="rc-quinzena-corriol" style={{ left: lx, top: ty, width: w, height: h }} viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
                  <path d={d} stroke="#2b2340" strokeOpacity=".3" strokeWidth={13 * Math.min(scale, 1.25)} fill="none" strokeLinecap="round" />
                  <path d={d} stroke="#f6edc2" strokeWidth={9 * Math.min(scale, 1.25)} fill="none" strokeLinecap="round" strokeDasharray="2 9" />
                </svg>
                {(() => {
                  const ring = (
                    <svg className="rc-quinzena-anell" viewBox="0 0 40 40" aria-hidden="true">
                      <circle cx="20" cy="20" r="17" />
                      <circle cx="20" cy="20" r="17" className="rc-quinzena-anell-fet" strokeDasharray={`${(done / 15) * 106.8} 106.8`} />
                      <text x="20" y="23.6">{done ? `${done}/15` : 'Nou'}</text>
                    </svg>
                  );
                  const portal = (
                    <span className="rc-quinzena-portal">
                      {lite ? null : <svg viewBox={`${MID - 190} ${cy - 190} 380 380`} aria-hidden="true" dangerouslySetInnerHTML={{ __html: m.ground }} />}
                      {ring}
                    </span>
                  );
                  const sign = (
                    <span className="rc-quinzena-retol">
                      <span className="rc-quinzena-nou">{done ? `${done}/15` : 'Nou'}</span>
                      <strong>{chapterName(quinzena)}</strong>
                      <small>capítol de la quinzena</small>
                    </span>
                  );
                  if (!compact)
                    return (
                      <button
                        type="button"
                        className="rc-quinzena"
                        style={{ left: px(to.x), top: py(to.y), width: 118 * Math.min(scale, 1.25) }}
                        aria-label={`Capítol de la quinzena: ${chapterName(quinzena)}, ${done} de 15 taulers fets`}
                        onClick={() => onQuinzena?.(quinzena)}
                      >
                        {portal}
                        {sign}
                      </button>
                    );
                  // El panell desplegat no surt de la pantalla.
                  const left = Math.min(cw - 96, Math.max(96, px(to.x)));
                  return (
                    <>
                      <button
                        type="button"
                        className={`rc-quinzena rc-quinzena-petit${openQ ? ' rc-obert' : ''}`}
                        style={{ left: px(to.x), top: py(to.y), width: 62 }}
                        aria-expanded={openQ}
                        aria-label={`Capítol de la quinzena: ${chapterName(quinzena)}, ${done} de 15 taulers fets. ${openQ ? 'Plega' : 'Desplega'}`}
                        onClick={() => setOpenQ((o) => !o)}
                      >
                        {portal}
                      </button>
                      {openQ && (
                        <div className="rc-quinzena-panell" role="group" aria-label="Capítol de la quinzena" style={{ left, top: py(to.y) + 38 }}>
                          <button type="button" className="rc-quinzena-tanca" aria-label="Plega" onClick={() => setOpenQ(false)}>
                            ×
                          </button>
                          {sign}
                          <span className="rc-quinzena-text">15 taulers a la teva mida. En acabar-los: ajudes, formes noves i fitxes especials.</span>
                          <button
                            type="button"
                            className="rc-quinzena-juga"
                            onClick={() => {
                              setOpenQ(false);
                              onQuinzena?.(quinzena);
                            }}
                          >
                            {done ? 'Continua' : 'Juga'} ▸
                          </button>
                        </div>
                      )}
                    </>
                  );
                })()}
              </>
            );
          })()}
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
              <span className="rc-mapa-jo-cara" data-color={remi} aria-hidden="true">
                <RemiFitxa color={remi} />
                {christmas && <i className="rc-barret" />}
              </span>
            </button>
          </div>
        </div>
      </div>

      <header className="rc-mapa-cap">
        <div className="rc-mapa-esquerra">
          <div className="rc-mapa-botons">
            {/* El Remi, l'avatar: a la tauleta i l'ordinador, el primer (cercle gran); al mòbil, al final de la fila. */}
            <button
              type="button"
              className="rc-mapa-avatar"
              data-color={remi}
              aria-label={`El teu Remi (${REMI_INFO[remi].name.toLowerCase()}): canvia l'avatar`}
              aria-haspopup="dialog"
              onClick={() => setAvatarOpen(true)}
            >
              <RemiFitxa color={remi} />
            </button>
            {onHome && (
              <button type="button" className="rc-boto-rodo" aria-label="Inici" onClick={onHome}>
                <BackIcon />
              </button>
            )}
            <button type="button" className="rc-boto-rodo rc-so" aria-label="Efectes sonors" aria-pressed={sound} onClick={onToggleSound}>
              <SpeakerIcon off={!sound} />
            </button>
            {music !== null && (
              <button type="button" className="rc-boto-rodo rc-so" aria-label="Música" title={musicTitle ? `Música: ${musicTitle}` : undefined} aria-pressed={music} onClick={onToggleMusic}>
                <MusicIcon off={!music} />
              </button>
            )}
          </div>
          <div className="rc-mapa-inventari" role="group" aria-label="Progrés acumulat">
            <p className="rc-mapa-marques">
              <span aria-label={`${totalStars} estrelles acumulades`}><i aria-hidden="true">★</i> {totalStars}</span>
              <span>Rècord <b>{record.toLocaleString('ca')}</b></span>
              <button type="button" className="rc-mapa-album" aria-label={`Àlbum de postals: ${postcards}`} onClick={() => setAlbum({ open: null })}>
                <PostalIcon />
                {postcards}
              </button>
            </p>
          </div>
        </div>
        {/* La corba del sol: on és el sol (o la lluna) ara. */}
        <RemiCrackSol clock={clock} />
        {/* Al mòbil dret, les ajudes: cercles en fila que suren damunt del mapa (en tocar-ne una, s'explica). */}
        <div className="rc-mapa-ajudes" role="group" aria-label="Ajudes acumulades">
          {PRIZE_IDS.map((id) => (
            <button
              key={id}
              type="button"
              className="rc-mapa-ajuda"
              data-ajuda={id}
              aria-label={`${HELP_INFO[id].name}: en tens ${helps[id]}. Com funciona`}
              title={HELP_INFO[id].name}
              onClick={() => setHelpInfo(id)}
            >
              <RemiCrackHelpIcon id={id} />
              <b>{helps[id]}</b>
            </button>
          ))}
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
      <Torres helps={helps} current={current} stars={totalStars} record={record} marks={marks} clock={clock} onHelp={setHelpInfo} postcards={postcards} onAlbum={() => setAlbum({ open: null })} />
      {intro && welcome.length > 0 && !album && !postal && !chestOpen && <div className="rc-selfie-welcome">
        <button type="button" onClick={() => { dismiss(); setAlbum({open: null}); }}>
          <strong>Les selfies del Remi</strong>
          <span>{welcome.map(c => <Selfie key={c} chapter={c} pixels={600} color={book[c]!.color} />)}</span>
        </button>
        <button type="button" aria-label="Amaga les selfies" onClick={dismiss}>×</button>
      </div>}
      {album && <RemiCrackAlbum book={book} opened={openedChests} color={remi} onChest={onChest} current={current} stars={stars} open={album.open} onClose={() => { setAlbum(null); dismiss(); }} />}
      {postal && !album && (
        <button
          type="button"
          className="rc-mapa-regal rc-mapa-postal"
          onClick={() => {
            setAlbum({ open: postal });
            setPostal(null);
          }}
        >
          <PostalIcon />
          <span>
            <strong>{book[postal] ? 'Selfie completa!' : 'Et falten cofres!'}</strong>
            Capítol {postal} · mira-la a l’àlbum
          </span>
        </button>
      )}
      {helpInfo && <RemiCrackAjudaInfo id={helpInfo} count={helps[helpInfo]} onClose={() => setHelpInfo(null)} />}

      {avatarOpen && (
        <RemiCrackAvatar
          color={remi}
          stars={totalStars}
          onPick={(color) => {
            setRemi(color);
            saveAvatar(color);
          }}
          onClose={() => setAvatarOpen(false)}
        />
      )}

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
        {onLearn && <button type="button" className="rc-apren-map" onClick={onLearn}><span aria-hidden="true">▶ </span>Com es juga?</button>}
        <p className="rc-mapa-on">
          Capítol {here} · {chapterMap(here, christmas, month).land.name}
          {seasonOf(clock) ? ` · ${seasonInfo(seasonOf(clock)!).tagline}` : ''}
          {festaOf(clock) ? ` · Avui, ${festaOf(clock)!.name}` : ''}
        </p>
        <div className="rc-mapa-accions">
          {waiting ? (
            <button type="button" className="rc-boto-gran rc-mapa-juga rc-mapa-espera" disabled>
              Torna demà: {LEVELS_PER_DAY} nivells nous
            </button>
          ) : (
            <button type="button" className="rc-boto-gran rc-mapa-juga" onClick={() => onPlay(current)}>
              Juga el nivell {current}
            </button>
          )}
          {/* Els dos daus: en gris mentre queden nivells al camí; actius quan s'han fet tots els oberts. */}
          {onRandom && (
            <button
              type="button"
              className="rc-boto-rodo rc-mapa-daus"
              data-actiu={waiting ? '' : undefined}
              disabled={!waiting}
              aria-label={waiting ? 'Tauler a l’atzar' : 'Tauler a l’atzar: quan hagis fet tots els nivells oberts'}
              title={waiting ? 'Juga un tauler a l’atzar' : 'Quan hagis fet tots els nivells oberts, podràs jugar taulers a l’atzar'}
              onClick={onRandom}
            >
              <DausIcon />
            </button>
          )}
        </div>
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
function Torres({ helps, current, stars, record, marks, clock, onHelp, postcards, onAlbum }: { helps: Helps; current: number; stars: number; record: number; marks?: Marks; clock: Date; onHelp: (id: PrizeId) => void; postcards: number; onAlbum: () => void }) {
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
              <button type="button" className="rc-torre-boto" aria-label={`${HELP_INFO[id].name}: en tens ${helps[id]}. Com funciona`} onClick={() => onHelp(id)}>
                <span className="rc-torre-cercle">
                  <RemiCrackHelpIcon id={id} />
                  <b>{helps[id]}</b>
                </span>
                <span className="rc-torre-nom">{HELP_INFO[id].name}</span>
              </button>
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
        <button type="button" className="rc-torre-album" onClick={onAlbum}>
          <PostalIcon />
          <span>Àlbum de postals</span>
          <b>{postcards}</b>
        </button>
      </aside>
    </>
  );
}

/** Una postal (l'àlbum dels capítols acabats). */
function PostalIcon() {
  return (
    <svg className="rc-postal-icona" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="m3 16 5-5 4 4 3-3 6 6" />
      <circle cx="16" cy="9" r="1.6" />
    </svg>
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
