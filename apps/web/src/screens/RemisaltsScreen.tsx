import { useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import { ArrowIcon, BackIcon, HelpIcon, HintIcon, ResetIcon, SpeakerIcon, UndoIcon } from '../components/icons';
import { dayKey } from '../dia/daily';
import levels from '../remisalts/levels';
import {
  isOpen, LEVELS, loadStore, nextLevel, PER_SERIES, readProgress, recordFinish, saveProgress, saveStore, starsFor, type Play,
} from '../remisalts/progress';
import { colorOf, decode, firstTile, goodJumps, jumps, links, numberOf, type Direction, type Level } from '../remisalts/puzzle';
import './Remisalts.css';

const colors = ['blau', 'vermell', 'groc', 'negre'];
const symbols = ['●', '◆', '▲', '■'];
const tileName = (tile: number) => numberOf(tile) + ' ' + colors[colorOf(tile)];
const plural = (n: number, one: string, many: string) => n + ' ' + (n === 1 ? one : many);
const keys: Record<string, Direction> = { ArrowUp: 0, ArrowRight: 1, ArrowDown: 2, ArrowLeft: 3 };
// Una pausa llarga no compta com a temps de joc.
const LONGEST_THOUGHT = 120_000;

const newPlay = (level: Level): Play => ({ route: [level.path[0]], hints: 0, undos: 0, elapsed: 0 });

/** Recupera la partida només si tots els salts desats són vàlids. */
function restore(level: Level, play?: Play): Play {
  if (!play || play.route[0] !== level.path[0] || play.route.length >= level.path.length) return newPlay(level);
  const legal = play.route.every((cell, i) => !i || jumps(level, play.route.slice(0, i)).includes(cell));
  return legal ? play : newPlay(level);
}

function Stars({ count }: { count: number }) {
  return <span className="rj-stars" role="img" aria-label={plural(count, 'estrella', 'estrelles') + ' de 3'}>
    {[1, 2, 3].map(n => <span key={n} data-on={n <= count || undefined}>★</span>)}
  </span>;
}

export function RemisaltsScreen({ onHome }: { onHome(): void }) {
  const [store, setStore] = useState(loadStore);
  const [progress, setProgress] = useState(readProgress);
  const [index, setIndex] = useState(() => isOpen(progress, progress.current) ? progress.current : nextLevel(progress, LEVELS - 1));
  const level = useMemo(() => decode(levels[index]), [index]);
  const [play, setPlay] = useState(() => restore(level, store.plays[index]));
  const [message, setMessage] = useState('');
  const [tip, setTip] = useState(-1);
  const [refused, setRefused] = useState({ cell: -1, id: 0 });
  const [won, setWon] = useState(false);
  const lastAction = useRef(performance.now());
  const audio = useRef<AudioContext | null>(null);
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const swiped = useRef(false);
  const help = useRef<HTMLDialogElement>(null);
  const chooser = useRef<HTMLDialogElement>(null);
  const win = useRef<HTMLDialogElement>(null);

  const { route } = play;
  const current = route[route.length - 1];
  const total = level.path.length;
  const left = total - route.length;
  const done = left === 0;
  const options = done ? [] : jumps(level, route);
  const stuck = !done && !options.length;
  const good = goodJumps(level, route);
  const next = nextLevel(progress, index);
  const series = Math.floor(index / PER_SERIES);
  const seriesSolved = Array.from({ length: PER_SERIES }, (_, i) => !!progress.best[series * PER_SERIES + i]);

  useEffect(() => () => { void audio.current?.close(); }, []);
  // El diàleg espera que s’acabi l’últim salt. Així el toc no arriba als botons.
  useEffect(() => {
    if (!won) return;
    const timer = window.setTimeout(() => win.current?.showModal(), 450);
    return () => window.clearTimeout(timer);
  }, [won]);

  function tone(step: number, delay = 0, volume = .07) {
    if (!store.sound) return;
    try {
      const ctx = audio.current ??= new AudioContext();
      if (ctx.state === 'suspended') void ctx.resume();
      const oscillator = ctx.createOscillator(), gain = ctx.createGain(), at = ctx.currentTime + delay;
      // L’escala pentatònica puja una nota a cada salt.
      oscillator.type = 'triangle';
      oscillator.frequency.value = 220 * 2 ** (([0, 2, 4, 7, 9][step % 5] + 12 * Math.floor(step / 5)) / 12);
      gain.gain.setValueAtTime(volume, at);
      gain.gain.exponentialRampToValueAtTime(.0001, at + .3);
      oscillator.connect(gain).connect(ctx.destination);
      oscillator.start(at);
      oscillator.stop(at + .32);
    } catch { /* El navegador no permet reproduir so. */ }
  }

  function timed(): Play {
    const now = performance.now();
    const elapsed = play.elapsed + Math.min(now - lastAction.current, LONGEST_THOUGHT);
    lastAction.current = now;
    return { ...play, elapsed };
  }

  function commit(updated: Play) {
    const finished = updated.route.length === total;
    const plays = { ...store.plays };
    const stars = { ...store.stars };
    const nextProgress = { ...progress, best: { ...progress.best }, days: [...progress.days], current: index,
      started: !finished && (updated.route.length > 1 || updated.undos + updated.hints > 0) };
    if (finished) {
      delete plays[index];
      stars[index] = Math.max(stars[index] ?? 0, starsFor(updated));
      recordFinish(nextProgress, { day: dayKey(), level: index, hints: updated.hints, tiles: total - 1,
        seconds: Math.max(1, Math.round(updated.elapsed / 1000)) });
      // En tornar-hi, s’obre directament el següent repte pendent.
      const pending = nextLevel(nextProgress, index);
      if (pending >= 0) nextProgress.current = pending;
      setWon(true);
      [0, 2, 4, 7].forEach((n, i) => tone(5 + n, .12 + i * .1));
    } else plays[index] = updated;
    const nextStore = { ...store, plays, stars };
    setPlay(updated);
    setStore(nextStore);
    saveStore(nextStore);
    setProgress(nextProgress);
    saveProgress(nextProgress);
  }

  function refuse(cell: number, text: string) {
    setRefused(({ id }) => ({ cell, id: id + 1 }));
    setMessage(text);
    tone(0, 0, .035);
  }

  function jump(cell: number) {
    if (done || cell === current) return;
    if (options.includes(cell)) {
      const updated = { ...timed(), route: [...route, cell] };
      setMessage('');
      setTip(-1);
      tone(Math.min(route.length - 1, 14));
      commit(updated);
      return;
    }
    const from = tileName(level.tiles[current]), to = tileName(level.tiles[cell]);
    const sameLine = cell % level.size === current % level.size ||
      Math.floor(cell / level.size) === Math.floor(current / level.size);
    refuse(cell, !links(level.tiles[current], level.tiles[cell]) ? `El ${from} i el ${to} no lliguen.` :
      sameLine ? 'Hi ha una altra fitxa al mig.' : 'Només pots saltar en línia recta.');
  }

  function go(direction: Direction) {
    if (done) return;
    const cell = firstTile(level, new Set(route), current, direction);
    if (cell >= 0) jump(cell);
    else refuse(current, 'No queda cap fitxa en aquesta direcció.');
  }

  function backTo(length: number) {
    if (done || route.length <= length) return;
    setMessage('');
    setTip(-1);
    commit({ ...timed(), route: route.slice(0, length), undos: play.undos + 1 });
  }

  function hint() {
    if (done || tip >= 0) return;
    const extra = route.length - 1 - good;
    if (extra) {
      setMessage(extra === 1 ? 'L’últim salt no porta enlloc. Desfés-lo i busca un altre camí.' :
        `Els últims ${extra} salts no porten enlloc. Has tornat a l’últim punt amb sortida.`);
      if (extra === 1) commit({ ...timed(), hints: play.hints + 1 });
      else commit({ ...timed(), route: route.slice(0, good + 1), hints: play.hints + 1, undos: play.undos + 1 });
      return;
    }
    const target = level.path[route.length];
    setTip(target);
    setMessage(`Salta al ${tileName(level.tiles[target])}.`);
    commit({ ...timed(), hints: play.hints + 1 });
  }

  function open(target: number) {
    const opened = decode(levels[target]);
    win.current?.close();
    chooser.current?.close();
    setIndex(target);
    setPlay(restore(opened, store.plays[target]));
    setWon(false);
    setMessage('');
    setTip(-1);
    lastAction.current = performance.now();
    const updated = { ...progress, current: target, started: !!store.plays[target] };
    setProgress(updated);
    saveProgress(updated);
  }

  function choose() {
    win.current?.close();
    chooser.current?.showModal();
    chooser.current?.querySelector('[aria-current]')?.scrollIntoView({ block: 'center' });
  }

  function toggleSound() {
    const updated = { ...store, sound: !store.sound };
    setStore(updated);
    saveStore(updated);
  }

  const keyboard = useRef((_event: KeyboardEvent) => {});
  keyboard.current = event => {
    if (event.altKey || event.ctrlKey || event.metaKey || document.querySelector('dialog[open]')) return;
    if (event.key in keys) go(keys[event.key]);
    else if (event.key === 'Backspace') backTo(route.length - 1);
    else return;
    event.preventDefault();
  };
  useEffect(() => {
    const listener = (event: KeyboardEvent) => keyboard.current(event);
    document.addEventListener('keydown', listener);
    return () => document.removeEventListener('keydown', listener);
  }, []);

  function release(event: PointerEvent) {
    const start = swipe.current;
    swipe.current = null;
    if (!start) return;
    const dx = event.clientX - start.x, dy = event.clientY - start.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
    swiped.current = true;
    go(Math.abs(dx) > Math.abs(dy) ? dx > 0 ? 1 : 3 : dy > 0 ? 2 : 0);
  }

  const place = (cell: number): CSSProperties => ({
    '--x': cell % level.size, '--y': Math.floor(cell / level.size),
  } as CSSProperties);
  const status = message || (stuck ? 'Sense sortida. Desfés i prova un altre ordre.' :
    route.length === 1 ? 'Toca una fitxa marcada o llisca cap on vulguis saltar.' : '');
  const earned = starsFor(play);

  return (
    <section className="rj" aria-label="RemiSalts" data-no-app-swipe>
      <header className="rj-top">
        <button onClick={onHome} aria-label="Inici"><BackIcon /></button>
        <h1>Remi<span>Salts</span></h1>
        <button onClick={toggleSound} aria-label={store.sound ? 'Silencia el so' : 'Activa el so'}>
          <SpeakerIcon off={!store.sound} />
        </button>
        <button onClick={() => help.current?.showModal()} aria-label="Com es juga"><HelpIcon /></button>
      </header>
      <div className="rj-info">
        <button className="rj-level" onClick={choose} aria-label={`Repte ${index + 1}, tria’n un altre`}>Repte {index + 1} <span aria-hidden="true">⌄</span></button>
        <span className="rj-left">{done ? 'Tauler buidat!' : left === 1 ? 'Queda 1 salt' : `Queden ${left} salts`}</span>
      </div>
      <div className="rj-meter" aria-hidden="true"><i style={{ width: 100 * (route.length - 1) / (total - 1) + '%' }} /></div>
      <div className="rj-frame">
        <div className="rj-board" role="group" aria-label="Tauler del RemiSalts" data-stuck={stuck || undefined}
          key={index} style={{ '--size': level.size } as CSSProperties}
          onPointerDown={event => { swiped.current = false; swipe.current = { x: event.clientX, y: event.clientY }; }}
          onPointerUp={release} onPointerCancel={() => { swipe.current = null; }}>
          {level.tiles.map((tile, cell) => <span key={cell} className="rj-hole" style={place(cell)} data-used={!!tile || undefined} />)}
          {level.tiles.map((tile, cell) => {
            if (!tile) return null;
            const gone = cell !== current && route.includes(cell);
            const reachable = options.includes(cell);
            return (
              <button key={cell} className="rj-tile" style={place(cell)} data-cell={cell} data-color={colorOf(tile)}
                data-gone={gone || undefined} data-current={cell === current || undefined}
                data-reachable={reachable || undefined} data-tip={cell === tip || undefined}
                disabled={gone || done} aria-hidden={gone || undefined} aria-current={cell === current || undefined}
                aria-label={`${tileName(tile)}, fila ${Math.floor(cell / level.size) + 1}, columna ${cell % level.size + 1}${reachable ? ', hi pots saltar' : ''}`}
                onClick={() => { if (!swiped.current) jump(cell); }}>
                <span key={cell === refused.cell ? refused.id : 0} data-refused={cell === refused.cell && !!message || undefined}>
                  {numberOf(tile)}<small>{symbols[colorOf(tile)]}</small>
                </span>
              </button>
            );
          })}
          <span className="rj-crown" style={place(current)} aria-hidden="true"><b>♛</b></span>
        </div>
      </div>
      <p className="rj-message" role="status" data-stuck={stuck || undefined}>{status}</p>
      <div className="rj-tools">
        <button onClick={() => backTo(route.length - 1)} disabled={done || route.length === 1} data-pulse={stuck || undefined}><UndoIcon /> Desfés</button>
        <button onClick={hint} disabled={done || tip >= 0}><HintIcon /> Pista</button>
        <button onClick={() => backTo(1)} disabled={done || route.length === 1}><ResetIcon /> Reinicia</button>
      </div>
      <div className="rj-series" role="img" aria-label={`Sèrie ${series + 1}, ${seriesSolved.filter(Boolean).length} de ${PER_SERIES} resolts`}>
        <span>Sèrie {series + 1}</span>
        {seriesSolved.map((solved, i) => <i key={i} data-on={solved || undefined} data-here={i === index % PER_SERIES || undefined} />)}
      </div>

      <dialog ref={win} aria-labelledby="rj-won" className="rj-win">
        <h2 id="rj-won">{index % PER_SERIES === PER_SERIES - 1 ? 'Cim de la sèrie superat!' : 'Tauler buidat!'}</h2>
        <Stars count={earned} />
        <p>{earned === 3 ? 'Perfecte. Sense pistes i sense fer cap pas enrere.' :
          [play.hints ? plural(play.hints, 'pista', 'pistes') : 'Sense pistes',
            play.undos ? plural(play.undos, 'cop enrere', 'cops enrere') : 'sense fer cap pas enrere'].join(' · ')}</p>
        <div className="rj-series" aria-hidden="true">
          <span>Sèrie {series + 1}</span>
          {seriesSolved.map((solved, i) => <i key={i} data-on={solved || undefined} data-here={i === index % PER_SERIES || undefined} />)}
        </div>
        {next >= 0 ? <button className="rj-primary" onClick={() => open(next)}>Repte {next + 1} <ArrowIcon /></button> :
          <p><strong>Has resolt els {LEVELS} reptes!</strong></p>}
        <div className="rj-tools">
          {earned < 3 && <button onClick={() => open(index)}><ResetIcon /> Repeteix</button>}
          <button onClick={choose}>Reptes</button>
          <button onClick={onHome}>Inici</button>
        </div>
      </dialog>

      <dialog ref={chooser} aria-labelledby="rj-choose" className="rj-chooser">
        <h2 id="rj-choose">Tria un repte</h2>
        <p>{Object.keys(progress.best).length} de {LEVELS} resolts · {Object.values(store.stars).reduce((a, b) => a + b, 0)} ★</p>
        <div className="rj-list">
          {Array.from({ length: LEVELS / PER_SERIES }, (_, s) => (
            <section key={s} aria-label={'Sèrie ' + (s + 1)}>
              <h3>Sèrie {s + 1}</h3>
              <div>{Array.from({ length: PER_SERIES }, (_, i) => {
                const id = s * PER_SERIES + i;
                const stars = store.stars[id] ?? (progress.best[id] ? 1 : 0);
                const available = isOpen(progress, id);
                return <button key={id} disabled={!available} aria-current={id === index || undefined} data-solved={!!stars || undefined}
                  aria-label={`Repte ${id + 1}${stars ? ', ' + plural(stars, 'estrella', 'estrelles') : available ? '' : ', tancat'}`}
                  onClick={() => open(id)}>{id + 1}<small aria-hidden="true">{stars ? '★'.repeat(stars) : available ? '·' : '🔒'}</small></button>;
              })}</div>
            </section>
          ))}
        </div>
        <form method="dialog"><button className="rj-primary">Tanca</button></form>
      </dialog>

      <dialog ref={help} aria-labelledby="rj-how">
        <h2 id="rj-how">Com es juga</h2>
        <p>Salta de fitxa en fitxa fins que només en quedi una. La que deixes desapareix.</p>
        <ul>
          <li>Salta en horitzontal o vertical a la <strong>primera fitxa</strong> que trobis. No en pots passar cap per sobre.</li>
          <li>La nova fitxa ha de tenir el <strong>mateix número</strong> o ser l’anterior o la següent del <strong>mateix color</strong>.</li>
          <li>Les fitxes a què pots saltar tenen el marc clar. Toca-les, llisca el dit pel tauler o fes servir les fletxes.</li>
        </ul>
        <p>Cada repte té una única solució. Busca les fitxes amb una sola parella possible. O hi passes ara o seran l’última.</p>
        <p>★ Resolt · ★★ Sense pistes o sense desfer · ★★★ Sense cap de les dues coses. Sempre tens tres reptes pendents oberts.</p>
        <form method="dialog"><button className="rj-primary">Entesos</button></form>
      </dialog>
    </section>
  );
}
