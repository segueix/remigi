import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { TileColor } from '@remigi/core';
import { ColorShape } from '../components/TileView';
import { BackIcon, GiftIcon, HammerIcon, MovesIcon, MusicIcon, SpeakerIcon, SwapIcon } from '../components/icons';
import { ELEMENTS, debutsAt, type ElementId } from '../remicrack/elements';
import { ElementSample } from './RemiCrackPeces';
import { LEVELS_PER_DAY, type Helps } from '../remicrack/desat';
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
  onHome(): void;
  onLocked?(): void;
  /** Per a les proves: una data fixa. */
  now?: Date;
}

/**
 * El camí dels nivells (`remicrack/cami.ts`): un mapa infinit que puja, amb
 * un terra nou cada 30 nivells, la trena que uneix els nivells, objectes al
 * costat del camí i la llum de l'hora del jugador. Només es pot jugar el
 * nivell que toca (i repetir els fets).
 */
export function RemiCrackMapa({ current, open, helps, gift, onGiftSeen, stars, celebrate, sound, onToggleSound, music = null, onToggleMusic, onElement, onPlay, onHome, onLocked, now }: Props) {
  const scroller = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(() => (typeof window === 'undefined' ? 400 : window.innerWidth));
  const [clock, setClock] = useState(() => now ?? new Date());
  // El personatge és al nivell que toca, o a l'últim obert si toca esperar a demà.
  const reach = Math.min(current, open);
  const [avatarAt, setAvatarAt] = useState(celebrate ? celebrate.level : reach);
  const [shake, setShake] = useState<number | null>(null);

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
  const first = Math.max(1, here - 3);
  const last = here + 2;
  const fog = SPACING * 1.6;
  const top = chapterBounds(last).top - fog;
  const bottom = chapterBounds(first).bottom;
  const px = (x: number) => (x - x0) * scale;
  const py = (y: number) => (y - top) * scale;

  const chapters = useMemo(() => {
    const list = [];
    for (let c = last; c >= first; c--) list.push(chapterMap(c, christmas));
    return list;
  }, [first, last, christmas]);
  const ropes = useMemo(() => chapters.map((m) => chapterRope(m.chapter, current, christmas)), [chapters, current, christmas]);

  // En obrir, el nivell que toca queda a la vista (una mica per sota del mig).
  useLayoutEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const target = celebrate ? celebrate.level : reach;
    el.scrollTop = py(nodePos(target).y) - el.clientHeight * 0.58;
    // Només en obrir el mapa.
  }, []);

  const levels: number[] = [];
  for (let l = (first - 1) * CHAPTER_LENGTH + 1; l <= last * CHAPTER_LENGTH; l++) levels.push(l);
  const avatar = nodePos(avatarAt);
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
      <div className="rc-mapa-scroll" ref={scroller}>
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
            const left = p.x > MID ? px(p.x) - 150 * Math.min(scale, 1.2) : px(p.x) + 50 * Math.min(scale, 1.2);
            return (
              <div key={`t${m.chapter}`} className={m.newLand || m.chapter === 1 ? 'rc-mapa-retol rc-terra-nova' : 'rc-mapa-retol'} style={{ left, top: py(p.y) + 18 }}>
                <small>Capítol {m.chapter}</small>
                {(m.newLand || m.chapter === 1) && <strong>{m.land.name}</strong>}
              </div>
            );
          })}
          {/* La sortida. */}
          {first === 1 && (
            <div className="rc-mapa-sortida" style={{ left: px(MID), top: py(SPACING * 1.2) }}>
              {christmas ? 'Sortida · Bon Nadal!' : 'Sortida'}
            </div>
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
          <div className="rc-mapa-jo" style={{ left: px(avatar.x), top: py(avatar.y) }} aria-hidden="true">
            <span className="rc-mapa-jo-cara">{christmas && <i className="rc-barret" />}</span>
          </div>
        </div>
      </div>

      <header className="rc-mapa-cap">
        <div className="rc-mapa-esquerra">
          <div className="rc-mapa-botons">
            <button type="button" className="rc-boto-rodo" aria-label="Inici" onClick={onHome}>
              <BackIcon />
            </button>
            <button type="button" className="rc-boto-rodo rc-so" aria-label="Efectes sonors" aria-pressed={sound} onClick={onToggleSound}>
              <SpeakerIcon off={!sound} />
            </button>
            {music !== null && (
              <button type="button" className="rc-boto-rodo rc-so" aria-label="Música de Nadal" aria-pressed={music} onClick={onToggleMusic}>
                <MusicIcon off={!music} />
              </button>
            )}
          </div>
          <p className="rc-mapa-ajudes" aria-label={`Ajudes: ${helps.martell} martells, ${helps.canvi} intercanvis lliures, ${helps.moviments} de +3 moviments`}>
            <span>
              <HammerIcon />
              {helps.martell}
            </span>
            <span>
              <SwapIcon />
              {helps.canvi}
            </span>
            <span>
              <MovesIcon />
              {helps.moviments}
            </span>
          </p>
        </div>
        <RemiCrackLogo />
      </header>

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
