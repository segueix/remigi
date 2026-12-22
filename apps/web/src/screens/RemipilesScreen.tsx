import { useMemo, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import levels from '../remipiles/levels';
import { series, type Play } from '../remipiles/progress';
import { apply, canMove, decode, HEIGHT, isDone, moves, solve, solved, type Move, type Piles } from '../remipiles/puzzle';
import { plural, SeriesScreen, TileFace, tileName } from '../series/SeriesScreen';
import { usePath } from '../series/usePath';
import { useSeries } from '../series/useSeries';
import './Remipiles.css';

// Prou per a gairebé totes les posicions sense aturar un telèfon.
const HINT_LIMIT = 8_000;
const keyOf = (piles: Piles) => piles.map(pile => pile.join('.')).join('|');
const pathOf = (index: number) => levels[index][1].match(/../g)!.map(m => [Number(m[0]), Number(m[1])] as Move);

/** Recupera la partida només si tots els moviments desats són vàlids. */
function restore(index: number, play?: Play): Play {
  let piles = decode(levels[index][0]);
  const legal = play?.history.every(move => {
    if (solved(piles) || !canMove(piles, move[0], move[1])) return false;
    piles = apply(piles, move);
    return true;
  });
  return play && legal && !solved(piles) ? play : { history: [], hints: 0, undos: 0, elapsed: 0 };
}

export function RemipilesScreen({ onHome }: { onHome(): void }) {
  const [message, setMessage] = useState('');
  const [tip, setTip] = useState<Move | null>(null);
  const [selected, setSelected] = useState(-1);
  const [offset, setOffset] = useState<{ x: number; y: number } | null>(null);
  const [refused, setRefused] = useState({ pile: -1, id: 0 });
  const game = useSeries({ path: usePath(series), restore, steps: i => decode(levels[i][0]).flat().length, onOpen: clear });
  const { index, play } = game;
  const { history } = play;
  const start = useMemo(() => decode(levels[index][0]), [index]);
  const piles = useMemo(() => history.reduce(apply, start), [history, start]);
  const board = useRef<HTMLDivElement>(null);
  const drag = useRef<{ id: number; pile: number; x: number; y: number; wasSelected: boolean } | null>(null);
  // La resta de la solució trobada per l’última pista, mentre se segueixi.
  const plan = useRef<{ key: string; path: Move[] } | null>(null);

  const done = solved(piles);
  const total = start.flat().length;
  const placed = piles.filter(isDone).flat().length;
  const stuck = !done && !moves(piles).length;
  const rows = piles.length > 5 ? 2 : 1;
  const cols = Math.ceil(piles.length / rows);
  const last = history[history.length - 1];

  function clear() {
    setMessage('');
    setTip(null);
    setSelected(-1);
    setOffset(null);
  }
  function save(change: Partial<Play>) {
    const next = change.history ?? history;
    game.commit(change, { started: next.length > 0, finished: solved(next.reduce(apply, start)) });
  }
  function refuse(pile: number, text: string) {
    setRefused(({ id }) => ({ pile, id: id + 1 }));
    setMessage(text);
    game.tone(0, 0, .035);
  }

  function pick(pile: number) {
    if (!piles[pile].length) return;
    setMessage('');
    setSelected(pile);
    game.tone(2, 0, .04);
  }

  function move(from: number, to: number) {
    if (canMove(piles, from, to)) {
      const next = apply(piles, [from, to]);
      clear();
      if (isDone(next[to]) && next[to].length === HEIGHT) [0, 2, 4].forEach((n, i) => game.tone(5 + n, i * .07));
      else game.tone(next[to].length + 2);
      if (tip && plan.current && tip[0] === from && tip[1] === to) {
        plan.current = { key: keyOf(next), path: plan.current.path.slice(1) };
      }
      save({ history: [...history, [from, to]] });
      return;
    }
    const target = piles[to];
    setSelected(-1);
    refuse(to, target.length >= HEIGHT ? 'Aquesta pila ja és plena.' :
      `El ${tileName(piles[from][piles[from].length - 1])} no lliga amb el ${tileName(target[target.length - 1])}.`);
  }

  function choose(pile: number) {
    if (done) return;
    if (selected < 0) pick(pile);
    else if (selected === pile) setSelected(-1);
    else move(selected, pile);
  }

  function backTo(length: number) {
    if (done || history.length <= length) return;
    clear();
    save({ history: history.slice(0, length), undos: play.undos + 1 });
  }

  function hint() {
    if (done || tip) return;
    clear();
    const key = keyOf(piles);
    const path = plan.current?.key === key && plan.current.path.length ? plan.current.path : solve(piles, HINT_LIMIT);
    if (path) {
      const [from, to] = path[0];
      plan.current = { key, path };
      setTip(path[0]);
      setMessage(`Passa el ${tileName(piles[from][piles[from].length - 1])} ` +
        (piles[to].length ? `damunt del ${tileName(piles[to][piles[to].length - 1])}.` : 'al lloc buit.'));
      save({ hints: play.hints + 1 });
      return;
    }
    // Es torna a l’última posició que forma part de la solució coneguda. El principi sempre en forma part.
    const solution = pathOf(index);
    const known = new Map<string, Move[]>();
    let position = start;
    solution.forEach((step, i) => {
      known.set(keyOf(position), solution.slice(i));
      position = apply(position, step);
    });
    const states = history.reduce<Piles[]>((list, step) => [...list, apply(list[list.length - 1], step)], [start]);
    const length = states.map(state => known.has(keyOf(state))).lastIndexOf(true);
    const back = history.length - length;
    if (back) {
      setMessage((path === null ? 'Des d’allà no hi havia sortida. ' : 'Per aquell camí es complicava molt. ') +
        `Has tornat ${plural(back, 'moviment', 'moviments')} enrere.`);
      save({ history: history.slice(0, length), hints: play.hints + 1, undos: play.undos + 1 });
    }
    plan.current = { key: keyOf(states[length]), path: known.get(keyOf(states[length]))! };
    if (!back) {
      setTip(plan.current.path[0]);
      save({ hints: play.hints + 1 });
    }
  }

  const pileAt = (x: number, y: number) => {
    const element = document.elementsFromPoint(x, y).find(node => node instanceof HTMLElement && node.dataset.pile);
    return element && board.current?.contains(element) ? Number((element as HTMLElement).dataset.pile) : -1;
  };

  function press(event: PointerEvent) {
    if (done || drag.current || event.button) return;
    const pile = pileAt(event.clientX, event.clientY);
    if (pile < 0) return;
    drag.current = { id: event.pointerId, pile, x: event.clientX, y: event.clientY, wasSelected: selected >= 0 };
    board.current!.setPointerCapture(event.pointerId);
  }

  function follow(event: PointerEvent) {
    const gesture = drag.current;
    if (gesture?.id !== event.pointerId || !piles[gesture.pile].length) return;
    const x = event.clientX - gesture.x, y = event.clientY - gesture.y;
    if (!offset && Math.hypot(x, y) < 12) return;
    if (!offset) pick(gesture.pile);
    setOffset({ x, y });
  }

  function release(event: PointerEvent) {
    const gesture = drag.current;
    if (gesture?.id !== event.pointerId) return;
    drag.current = null;
    setOffset(null);
    const target = pileAt(event.clientX, event.clientY);
    if (!offset) {
      if (target === gesture.pile) choose(target);
    } else if (target >= 0 && target !== gesture.pile) move(gesture.pile, target);
    else setSelected(-1);
  }

  function cancel() {
    drag.current = null;
    setOffset(null);
    setSelected(-1);
  }

  return (
    <SeriesScreen winTitle="Tot endreçat!" game={game} onHome={onHome}
      shape={{ cols, rows }} stuck={stuck} ratio={placed / total}
      left={done ? 'Tot endreçat!' : `${placed} de ${total} fitxes a lloc`}
      status={message || (stuck ? 'No queda cap moviment. Desfés i prova un altre ordre.' :
        history.length || selected >= 0 ? '' : 'Toca una pila i després on vols deixar-ne la fitxa de dalt.')}
      canUndo={!done && history.length > 0} canHint={!done && !tip}
      onUndo={() => backTo(history.length - 1)} onReset={() => backTo(0)} onHint={hint}
      help={<>
        <p>Endreça les fitxes fins que cada pila sigui una combinació.</p>
        <ul>
          <li>Només pots moure la fitxa de <strong>dalt</strong> de cada pila. Toca-la i toca on la vols deixar, o arrossega-la.</li>
          <li>La pots deixar en un lloc buit o damunt d’una fitxa amb el <strong>mateix número</strong>, o amb l’anterior o la següent del <strong>mateix color</strong>.</li>
          <li>Cada pila acabada és un grup de colors diferents o una escala, pujant o baixant. Té tres o quatre fitxes. A cada pila n’hi caben quatre.</li>
        </ul>
        <p>Guarda un lloc buit tant com puguis. Et farà falta per treure les fitxes que tapen les altres.</p>
      </>}>
      <div className="rj-board rj-stacks" ref={board} role="group" aria-label="Tauler del RemiPiles" key={index}
        data-holding={selected >= 0 || undefined} data-dragging={!!offset || undefined}
        onPointerDown={press} onPointerMove={follow} onPointerUp={release} onPointerCancel={cancel}>
        {piles.map((pile, i) => {
          const complete = isDone(pile);
          return (
            <button key={i} className="rj-pile" data-pile={i} data-done={complete || undefined} disabled={done}
              data-target={(selected >= 0 && canMove(piles, selected, i)) || undefined}
              data-tip={tip?.[1] === i || undefined} aria-pressed={i === selected}
              aria-label={`Pila ${i + 1}, ${pile.length ? pile.map(tileName).join(', ') : 'buida'}${complete ? ', feta' : ''}`}
              // Els tocs arriben pel gest del tauler. Aquí només hi ha el teclat i els lectors de pantalla.
              onClick={event => { if (event.detail === 0) choose(i); }}>
              {pile.map((tile, n) => {
                const top = n === pile.length - 1;
                const held = top && i === selected;
                return (
                  <span key={n + '-' + tile} className="rj-tile" data-color={Math.floor(tile / 10)} data-held={held || undefined}
                    data-landed={(top && last?.[1] === i) || undefined} data-tip={(top && tip?.[0] === i) || undefined}
                    style={held && offset ? { transform: `translate(${offset.x}px, ${offset.y}px)` } as CSSProperties : undefined}>
                    <TileFace tile={tile} refused={top && i === refused.pile && message ? refused.id : 0} />
                  </span>
                );
              })}
            </button>
          );
        })}
      </div>
    </SeriesScreen>
  );
}
