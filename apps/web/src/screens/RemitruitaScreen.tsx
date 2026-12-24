import { useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent } from 'react';
import levels from '../remitruita/levels';
import { series, type Play } from '../remitruita/progress';
import { canServe, decode, flip, flipped, replay, solve, type Pile } from '../remitruita/puzzle';
import { plural, SeriesScreen, TileFace, tileName } from '../series/SeriesScreen';
import { usePath } from '../series/usePath';
import { useSeries } from '../series/useSeries';
import './Remitruita.css';

// Les mides del dibuix van en fitxes d'alt: el buit de dalt, la paella i l'amplada del tauler.
const AIR = .8, PAN = 1.2, SHAPE = .74;
// El gir s'acaba abans que marxin les fitxes. Són les durades de Remitruita.css.
const TURN_MS = 270, SERVE_MS = 260;

/** Recupera la partida només si tots els girs desats es podien fer. */
function restore(index: number, play?: Play): Play {
  const { pile: full, limit } = decode(levels[index]);
  let pile = full;
  const legal = play && play.route.length <= limit && play.route.every(count => {
    if (!Number.isInteger(count) || count < 2 || count > pile.length) return false;
    pile = flipped(pile, count);
    return true;
  });
  return legal && pile.length ? play : { route: [], hints: 0, undos: 0, elapsed: 0 };
}

export function RemitruitaScreen({ onHome }: { onHome(): void }) {
  const [message, setMessage] = useState('');
  /** Sota quantes fitxes és la pala: la del dit i la de la pista. Amb el teclat, va sota la fitxa enfocada. */
  const [aim, setAim] = useState(0);
  const [focused, setFocused] = useState(0);
  const [tip, setTip] = useState(0);
  const [refused, setRefused] = useState(0);
  // El gir que es veu i per quin pas va. La partida ja ha avançat: només és el dibuix.
  const [shown, setShown] = useState<{ route: number[] | null; step: number }>({ route: null, step: 0 });
  const board = useRef<HTMLDivElement>(null);
  const finger = useRef<{ id: number; count: number } | null>(null);
  const game = useSeries({ path: usePath(series), restore, steps: i => decode(levels[i]).shortest, onOpen: clear });
  const { index, play } = game;
  const { route } = play;

  const { pile: full, limit } = useMemo(() => decode(levels[index]), [index]);
  const steps = useMemo(() => route.length ? flip(replay(full, route.slice(0, -1)), route[route.length - 1]) : [full], [full, route]);
  const pile = steps[steps.length - 1];
  const step = shown.route === route ? Math.min(shown.step, steps.length - 1) : steps.length - 1;
  const left = limit - route.length;
  const done = !pile.length;
  const spent = !done && !left;
  const stuck = spent || (!done && !canServe(pile));

  useEffect(() => {
    if (step >= steps.length - 1) return;
    const timer = window.setTimeout(() => setShown({ route, step: step + 1 }), step ? SERVE_MS : TURN_MS);
    return () => window.clearTimeout(timer);
  }, [route, step, steps]);

  function clear() {
    setMessage('');
    setAim(0);
    setTip(0);
    setRefused(0);
  }

  function turn(count: number) {
    if (done || spent) return;
    if (count < 2) {
      setRefused(n => n + 1);
      setMessage('Girar només la de dalt no canvia res. Posa la pala més avall.');
      game.tone(0, 0, .035);
      return;
    }
    clear();
    const now = [...route, count], after = flip(pile, count), rest = after[after.length - 1];
    const active = Number((document.activeElement as HTMLElement | null)?.dataset.tile);
    if (rest.length && pile.includes(active) && !rest.includes(active)) focus(rest, 0);
    setShown({ route: now, step: 0 });
    game.tone(2);
    after.slice(1).forEach((_, i) => { if (rest.length || i < after.length - 2) game.tone(7 + 2 * i, .27 + i * .26); });
    game.commit({ route: now }, { started: true, finished: !rest.length });
  }

  function backTo(length: number) {
    if (done || length < 0 || route.length <= length) return;
    clear();
    game.commit({ route: route.slice(0, length), undos: play.undos + 1 }, { started: length > 0 });
  }

  function hint() {
    if (done || tip) return;
    clear();
    const path = solve(pile, left).path;
    if (path) {
      const count = path[0];
      setTip(count);
      setMessage(count === pile.length ? 'Posa la pala a sota de tot i gira tota la pila.' :
        `Posa la pala sota el ${tileName(pile[count - 1])}. El ${tileName(pile[0])} quedarà damunt del ${tileName(pile[count])}.`);
      game.commit({ hints: play.hints + 1 }, { started: true });
      return;
    }
    // Un cop es perd la solució ja no torna: l'últim punt bo és el més llarg que encara en té.
    let good = route.length - 1;
    while (!solve(replay(full, route.slice(0, good)), limit - good).path) good--;
    setMessage(`Amb els girs que quedaven no hi havia sortida. Has tornat ${plural(route.length - good, 'gir', 'girs')} enrere, a l’últim punt bo.`);
    game.commit({ hints: play.hints + 1, undos: play.undos + 1, route: route.slice(0, good) }, { started: true });
  }

  /** Quantes fitxes hi ha des de dalt fins a la que toca el dit, o 0 si és fora de la pila. */
  function countAt({ clientX, clientY }: PointerEvent) {
    const box = board.current!.getBoundingClientRect();
    const row = Math.floor((clientY - box.top) / box.height * (full.length + AIR + PAN) - AIR - full.length + pile.length);
    if (clientX < box.left || clientX > box.right || clientY > box.bottom || row < -1) return 0;
    return Math.min(Math.max(row, 0), pile.length - 1) + 1;
  }
  function press(event: PointerEvent) {
    if (done || spent || finger.current || event.button) return;
    // Qui juga de pressa no ha d'esperar que s'acabi el dibuix del gir d'abans.
    setShown({ route, step: Infinity });
    const count = countAt(event);
    if (!count) return;
    finger.current = { id: event.pointerId, count };
    board.current!.setPointerCapture(event.pointerId);
    setMessage('');
    setAim(count);
  }
  function move(event: PointerEvent) {
    const gesture = finger.current;
    if (gesture ? gesture.id !== event.pointerId : event.pointerType !== 'mouse' || done || spent) return;
    const count = countAt(event);
    if (gesture) gesture.count = count;
    setAim(count);
  }
  function release(event: PointerEvent) {
    const gesture = finger.current;
    if (gesture?.id !== event.pointerId) return;
    finger.current = null;
    setAim(0);
    if (gesture.count) turn(gesture.count);
  }
  function cancel() {
    finger.current = null;
    setAim(0);
  }

  function focus(tiles: Pile, place: number) {
    const tile = tiles[Math.min(Math.max(place, 0), tiles.length - 1)];
    board.current?.querySelector<HTMLButtonElement>(`[data-tile="${tile}"]`)?.focus({ preventScroll: true });
  }
  function arrows(event: ReactKeyboardEvent, tile: number) {
    const way = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (!way) return;
    event.preventDefault();
    focus(pile, pile.indexOf(tile) + way);
  }

  const keyboard = useRef((_event: KeyboardEvent) => {});
  keyboard.current = event => {
    if (event.altKey || event.ctrlKey || event.metaKey || document.querySelector('dialog[open]')) return;
    if (event.key !== 'Backspace') return;
    backTo(route.length - 1);
    event.preventDefault();
  };
  useEffect(() => {
    const listener = (event: KeyboardEvent) => keyboard.current(event);
    document.addEventListener('keydown', listener);
    return () => document.removeEventListener('keydown', listener);
  }, []);

  const rows = full.length + AIR + PAN;
  /** L'alçada on és una fitxa en un pas del dibuix, o -1 si ja no hi és. */
  const heightAt = (tile: number, at: number) => {
    const place = steps[at]?.indexOf(tile) ?? -1;
    return place < 0 ? -1 : AIR + full.length - steps[at].length + place;
  };
  const turned = shown.route === route && route.length ? route[route.length - 1] : 0;
  const chosen = done || spent ? 0 : aim || pile.indexOf(focused) + 1;
  const spatula = done ? 0 : chosen || tip;
  const meets = spatula > 1 && spatula < pile.length ? [pile[0], pile[spatula]] : [];
  return (
    // La finestra de victòria espera que hagin marxat totes les combinacions en cadena.
    <SeriesScreen winTitle="Bon profit!" game={{ ...game, won: game.won && step === steps.length - 1 }} onHome={onHome}
      shape={{ cols: rows * SHAPE, rows }} stuck={stuck} ratio={1 - pile.length / full.length}
      detail={`Girs ${route.length}/${limit}`}
      left={done ? 'Al plat!' : plural(pile.length, 'fitxa', 'fitxes')}
      status={message || (spent ? 'No queden més girs. Desfés i prova un altre ordre.' :
        stuck ? 'Aquestes fitxes ja no es poden repartir totes. Desfés i prova un altre gir.' :
          meets.length ? `El ${tileName(meets[0])} quedarà damunt del ${tileName(meets[1])}.` :
            chosen === pile.length && chosen > 1 ? 'Giraràs tota la pila.' :
              !route.length ? 'Toca una fitxa per posar-hi la pala a sota. Tot el que té a sobre es gira.' : '')}
      canUndo={!done && route.length > 0} canHint={!done && !tip}
      onUndo={() => backTo(route.length - 1)} onReset={() => backTo(0)} onHint={hint}
      help={<>
        <p>Gira la truita fins que no quedi cap fitxa a la paella.</p>
        <ul>
          <li>Toca una fitxa per posar-hi <strong>la pala a sota</strong>. Aquella i totes les de sobre queden <strong>capgirades</strong>. Mentre no aixequis el dit, pots moure la pala.</li>
          <li>Quan hi ha <strong>tres fitxes o més de seguides</strong> que fan un grup (el mateix número en colors diferents) o una escala (números seguits d’un color, pujant o baixant), marxen cap al plat.</li>
          <li>A cada nivell tens un gir més que el mínim.</li>
        </ul>
        <p>Cada gir posa la fitxa de dalt al costat de la que hi ha sota la pala. Pensa quina quedarà a dalt després. Si un conjunt ha de tenir quatre fitxes, ajunta dues parelles.</p>
      </>}>
      <div className="rj-board tr-board" ref={board} role="group" aria-label="Paella del RemiTruita" key={index}
        data-stuck={stuck || undefined} data-still={step === steps.length - 1 || undefined}
        style={{ '--wide': rows * SHAPE * .64 } as CSSProperties}
        onPointerDown={press} onPointerMove={move} onPointerUp={release} onPointerCancel={cancel}
        onPointerLeave={() => { if (!finger.current) setAim(0); }}>
        <span className="tr-pan" aria-hidden="true" style={{ '--y': AIR + full.length } as CSSProperties} />
        {spatula > 0 && <span className="tr-spatula" aria-hidden="true" data-tip={spatula === tip || undefined}
          style={{ '--y': AIR + full.length - pile.length + spatula } as CSSProperties} />}
        {full.map(tile => {
          const y = heightAt(tile, step), place = pile.indexOf(tile), gone = y < 0;
          const landed = steps[0].indexOf(tile);
          return (
            <button key={tile} type="button" className="rj-tile tr-tile" data-tile={tile} data-color={Math.floor(tile / 10)}
              // Les que marxen surten d'on han fet la combinació.
              style={{ '--y': gone ? Math.max(heightAt(tile, step - 1), AIR) : y } as CSSProperties}
              data-gone={gone || undefined} data-lift={(place >= 0 && place < spatula) || undefined} data-meet={meets.includes(tile) || undefined}
              data-turn={landed >= 0 && landed < turned ? route.length % 2 ? 'odd' : 'even' : undefined}
              disabled={place < 0 || done || spent} aria-hidden={place < 0 || undefined}
              aria-label={tileName(tile) + (place < 0 ? '' : `, ${place + 1} de ${pile.length} des de dalt`)}
              onKeyDown={event => arrows(event, tile)}
              onFocus={event => { if (event.currentTarget.matches(':focus-visible')) setFocused(tile); }} onBlur={() => setFocused(0)}
              // Els tocs arriben pel gest del tauler. Aquí només hi ha el teclat i els lectors de pantalla.
              onClick={event => { if (event.detail === 0) turn(place + 1); }}>
              <TileFace tile={tile} refused={place === 0 && message ? refused : 0} />
            </button>
          );
        })}
      </div>
    </SeriesScreen>
  );
}
