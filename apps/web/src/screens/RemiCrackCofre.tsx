import { useEffect, useRef, useState } from 'react';
import { CHEST_NAMES, CHEST_SIZE, CHEST_TRIES, chestPrize, chestSwap, createChestBoard, type Chest } from '../remicrack/cofres';
import type { PrizeId } from '../remicrack/desat';
import { createRng, swapped, type Grid, type Pos } from '../remicrack/remicrack';
import { sfx, sfxMore } from '../remicrack/so';
import { HELP_INFO, RemiCrackHelpIcon } from './RemiCrackAjudes';
import { CHEST_VIEWBOX, chestSvg } from './RemiCrackCofreArt';
import { PieceView, label } from './RemiCrackPeces';
import { useGridSwipe } from '../ui/useGridSwipe';

/** El dibuix d'un cofre (al camí i a dalt del tauler). */
export function CofreArt({ chest, id }: { chest: Chest; id: string }) {
  return <svg className="rc-cofre-art" viewBox={CHEST_VIEWBOX} aria-hidden="true" dangerouslySetInnerHTML={{ __html: chestSvg(chest.style, id) }} />;
}

const key = (p: Pos) => `${p.row},${p.col}`;
const near = (a: Pos, b: Pos) => Math.abs(a.row - b.row) + Math.abs(a.col - b.col) === 1;

interface Props {
  pixels?: React.ReactNode;
  chest: Chest;
  /** S'ha guanyat una ajuda (qui crida la suma a les ajudes desades). */
  onPrize(id: PrizeId): void;
  onClose(): void;
}

/**
 * El cofre obert, damunt del camí: un tauler de 5×5 amb fitxes de l'1 al 3.
 * Es tenen `CHEST_TRIES` intents: cada intercanvi en gasta un i, si fa un
 * trio o una escala de tres, dona una ajuda a l'atzar.
 */
export function RemiCrackCofre({ pixels, chest, onPrize, onClose }: Props) {
  const rng = useRef(createRng((Date.now() ^ (chest.block * 7919)) >>> 0 || 1));
  const [grid, setGrid] = useState<Grid>(() => createChestBoard(rng.current));
  const [selected, setSelected] = useState<Pos | null>(null);
  const [tries, setTries] = useState(CHEST_TRIES);
  const [prizes, setPrizes] = useState<PrizeId[]>([]);
  const [burst, setBurst] = useState<Set<string>>(new Set());
  const [fresh, setFresh] = useState<Set<string>>(new Set());
  const [refused, setRefused] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const timers = useRef<number[]>([]);
  const done = tries <= 0 && !busy;

  useEffect(() => {
    sfxMore.regal();
    const list = timers.current;
    return () => list.forEach((t) => clearTimeout(t));
  }, []);

  const later = (fn: () => void, ms: number) => timers.current.push(window.setTimeout(fn, ms));

  const tap = (pos: Pos) => {
    if (busy || tries <= 0) return;
    if (!selected || (!near(selected, pos) && key(selected) !== key(pos))) {
      setSelected(pos);
      sfx.select();
      return;
    }
    if (key(selected) === key(pos)) {
      setSelected(null);
      return;
    }
    trySwap(selected, pos);
  };

  /** Canvia dues fitxes veïnes (amb dos tocs o lliscant el dit): gasta un intent. */
  const trySwap = (a: Pos, pos: Pos) => {
    if (busy || tries <= 0) return;
    if (pos.row < 0 || pos.col < 0 || pos.row >= CHEST_SIZE || pos.col >= CHEST_SIZE || !near(a, pos)) return;
    setSelected(null);
    setTries((n) => n - 1);
    const move = chestSwap(grid, a, pos, rng.current);
    if (!move.match) {
      // No combina: tremolen i l'intent es perd.
      sfx.refuse();
      setRefused(new Set([key(a), key(pos)]));
      setBusy(true);
      later(() => {
        setRefused(new Set());
        setBusy(false);
      }, 420);
      return;
    }
    // Combina: les fitxes es canvien, la combinació esclata i n'entren de noves.
    sfx.swap();
    setBusy(true);
    setGrid(swapped(grid, a, pos));
    setBurst(new Set(move.removed.map(key)));
    later(() => sfx.boom(0), 120);
    later(() => {
      const before = swapped(grid, a, pos);
      const changed = new Set<string>();
      for (let row = 0; row < CHEST_SIZE; row++)
        for (let col = 0; col < CHEST_SIZE; col++) if (move.grid[row]![col]?.id !== before[row]![col]?.id) changed.add(key({ row, col }));
      setBurst(new Set());
      setFresh(changed);
      setGrid(move.grid);
      const prize = chestPrize(rng.current);
      setPrizes((list) => [...list, prize]);
      onPrize(prize);
      sfxMore.regal();
    }, 560);
    later(() => {
      setFresh(new Set());
      setBusy(false);
    }, 1000);
  };

  /** El dit (`ui/useGridSwipe.ts`): lliscar una fitxa cap a la veïna, o tocar-ne una i després l'altra. */
  const { handlers: swipeHandlers } = useGridSwipe({
    canStart: () => !busy && tries > 0,
    onSwipe: trySwap,
    onTap: tap,
  });

  const cells: React.ReactNode[] = [];
  for (let row = 0; row < CHEST_SIZE; row++)
    for (let col = 0; col < CHEST_SIZE; col++) {
      const piece = grid[row]![col];
      const k = key({ row, col });
      const cls = [
        'remicrack-cel',
        'rc-cofre-cel',
        selected && key(selected) === k && 'triada',
        burst.has(k) && 'esclata',
        fresh.has(k) && 'nova',
        refused.has(k) && 'rc-cofre-no',
      ]
        .filter(Boolean)
        .join(' ');
      cells.push(
        <button key={k} type="button" className={cls} data-fila={row} data-col={col} aria-label={label(piece ?? null)} aria-pressed={selected ? key(selected) === k : false} disabled={done} onClick={(event) => {
            // Amb el dit o el ratolí ja respon el tauler (`useGridSwipe`); aquí, només el teclat.
            if (event.detail === 0) tap({ row, col });
          }}>
          {piece && <PieceView piece={piece} />}
        </button>,
      );
    }

  return (
    <div className="rc-cofre-capa" role="dialog" aria-modal="true" aria-label={CHEST_NAMES[chest.style]}>
      <div className="rc-cofre-finestra" data-cofre={chest.style}>
        <div className="rc-cofre-cap">
          <CofreArt chest={chest} id={`obert-${chest.block}`} />
          <div>
            <h3>{CHEST_NAMES[chest.style]}</h3>
            <p>Fes trios o escales de tres: cada combinació, una ajuda.</p>
          </div>
        </div>
        {pixels}
        <p className="rc-cofre-intents" aria-label={`Intents: ${tries} de ${CHEST_TRIES}`}>
          Intents
          {Array.from({ length: CHEST_TRIES }, (_, i) => (
            <i key={i} className={i < tries ? 'ple' : undefined} aria-hidden="true" />
          ))}
        </p>
        <div className="rc-cofre-tauler" role="grid" aria-label="Tauler del cofre" aria-busy={busy} {...swipeHandlers}>
          {cells}
        </div>
        <div className="rc-cofre-premis" aria-live="polite">
          {prizes.length === 0 ? (
            <span className="rc-cofre-cap-premi">{done ? 'Aquesta vegada no hi ha hagut ajudes.' : 'Els premis sortiran aquí.'}</span>
          ) : (
            prizes.map((id, i) => (
              <span key={i} className="rc-cofre-premi" data-ajuda={id}>
                <RemiCrackHelpIcon id={id} />
                <b>{HELP_INFO[id].name}</b>
              </span>
            ))
          )}
        </div>
        <button type="button" className="rc-boto-gran rc-cofre-tanca" disabled={!done} onClick={onClose}>
          {done ? (prizes.length ? 'Recull els premis' : 'Tanca') : `Queden ${tries} ${tries === 1 ? 'intent' : 'intents'}`}
        </button>
      </div>
    </div>
  );
}
