import { useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react';
import { CheckIcon, PencilIcon, RemisospitaIcon, TrashIcon } from '../components/icons';
import { ResultWindow } from '../components/ResultWindow';
import { useToday } from '../dia/useToday';
import { load, play, restore, save, type Game } from '../remisospita/game';
import levels from '../remisospita/levels';
import { readCases, recordCase, series } from '../remisospita/progress';
import { digits, duplicates, generate, hint, solved, type Hint } from '../remisospita/puzzle';
import { GameTop, Head, HelpDialog, LevelBar, LevelWin, NextLevel, Tools } from '../series/Frame';
import { usePath } from '../series/usePath';
import { useSeries } from '../series/useSeries';
import { dayStreak } from '../state/playerProgress';
import { plural } from '../ui/format';
import './Remisospita.css';

const colors = ['vermell', 'blau', 'groc', 'negre'];
const coord = (i: number) => `${'ABCD'[i % 4]}${1 + (i >> 2)}`;
const noteList = (mask: number) => digits.filter(n => mask & (1 << (n - 1)));
const levelCase = (index: number) => generate('nivell-' + levels[index]);

const useCases = (onOpen: () => void) => useSeries({ path: usePath(series), steps: () => 16, onOpen,
  restore: (index, saved) => ({ hints: 0, undos: 0, elapsed: 0, ...saved, game: restore(levelCase(index), saved?.game) }) });

export function RemisospitaScreen({ onHome }: { onHome(): void }) {
  const day = useToday();
  const [inLevels, setInLevels] = useState(true);
  const [round, setRound] = useState(0);
  const run = useCases(() => setRound(n => n + 1));
  return <Case key={inLevels ? round : day} day={day} run={run} index={inLevels ? run.index : null} onHome={onHome}
    onDaily={() => setInLevels(false)} onOpen={index => { run.open(index); setInLevels(true); }} />;
}

interface Props {
  day: string;
  run: ReturnType<typeof useCases>;
  index: number | null;
  onHome(): void;
  onDaily(): void;
  onOpen(index: number): void;
}

function Case({ day, run, index, onHome, onDaily, onOpen }: Props) {
  const p = useMemo(() => index === null ? generate(day) : levelCase(index), [day, index]);
  const [daily, setDaily] = useState(() => index === null ? load(day, p) : null);
  const game = daily ?? run.play.game;
  const { current, base } = game;
  const { values, notes, suspect } = current;
  const [selected, select] = useState(() => values.indexOf(0));
  const [pencil, setPencil] = useState(false);
  const [tip, setTip] = useState<Hint>();
  const help = useRef<HTMLDialogElement>(null);
  const map = useRef<HTMLDialogElement>(null);
  const grid = useRef<HTMLDivElement>(null);
  const repeats = duplicates(p, values);
  const done = solved(p, values, suspect);
  const [shown, setShown] = useState(done);
  const full = !values.includes(0);
  const filled = values.filter(Boolean).length;
  const marked = suspect === null ? null : p.sums[suspect];

  useEffect(() => {
    if (daily) save(day, daily);
    if (daily && done) recordCase(day, daily);
  }, [day, done, daily]);
  // El resultat espera que s’acabi l’últim gest. Així el toc no arriba als botons.
  useEffect(() => {
    if (!done) return;
    const timer = window.setTimeout(() => setShown(true), 450);
    return () => window.clearTimeout(timer);
  }, [done]);

  function store(next: Game, back: boolean) {
    const finished = solved(p, next.current.values, next.current.suspect);
    if (daily) {
      setDaily(next);
      if (finished) [0, 2, 4, 7].forEach((n, i) => run.tone(5 + n, .12 + i * .1));
      return;
    }
    run.commit({ game: next, hints: next.hints, undos: run.play.undos + Number(back) },
      { started: next.history.length > 0, finished });
  }

  function act(action: Parameters<typeof play>[2]) {
    if (action.type === 'hint' && tip) {
      setTip(tip.question ? { ...tip, question: undefined } : undefined);
      return;
    }
    const next = action.type === 'hint' ? hint(p, values) : undefined;
    if (next?.question) {
      select(next.cells[0]);
      setPencil(false);
    }
    setTip(next);
    const after = play(p, game, action);
    if (after === game) return;
    run.tone(action.type === 'write' ? action.n : action.type === 'suspect' ? 6 : 0);
    store(after, ['undo', 'reset', 'discard'].includes(action.type));
    if (action.type === 'reset') {
      select(p.given === 0 ? 1 : 0);
      setPencil(false);
    }
  }

  function write(n: number) {
    if (selected < 0 || done) return;
    act({ type: n && pencil ? 'note' : 'write', cell: selected, n });
  }

  function keyboard(event: KeyboardEvent, i: number) {
    if (done || event.altKey || event.ctrlKey || event.metaKey) return;
    const steps: Record<string, number> = { ArrowRight: 1, ArrowLeft: -1, ArrowUp: -4, ArrowDown: 4 };
    if (steps[event.key]) {
      let j = (i + steps[event.key] + 16) % 16;
      if (j === p.given) j = (j + steps[event.key] + 16) % 16;
      grid.current?.querySelector<HTMLButtonElement>(`[data-cell="${j}"]`)?.focus();
    } else if (/^[1-4]$/.test(event.key)) write(Number(event.key));
    else if (['Backspace', 'Delete', '0'].includes(event.key)) write(0);
    else return;
    event.preventDefault();
  }

  const message = tip?.question ?? tip?.text ?? (
    repeats.length ? 'Revisa els números repetits a les caselles marcades.' :
    full && !marked ? 'Ara toca la suma falsa per ratllar-la.' :
    full ? 'Encara no quadra. Revisa les sumes i la que has ratllat.' :
    pencil && values[selected] ? 'Per anotar possibilitats, tria una casella buida.' :
    pencil ? 'Toca un número per afegir-lo o treure’l de les notes.' :
    base ? 'Estàs provant una hipòtesi. Si la descartes, tornaràs al punt de partida.' :
    marked ? `Has ratllat el ${marked.total}. Toca’l de nou per desmarcar-lo o tria una altra suma.` :
    'Cada cercle indica la suma de les dues fitxes que toca. Toca la suma falsa per ratllar-la.'
  );

  return (
    <section className="rs" aria-label="RemiSospita">
      <Head>
        <GameTop name="RemiSospita" onHome={onHome} sound={run.path.sound} onSound={run.path.toggleSound} onHelp={() => help.current?.showModal()} />
        <LevelBar path={run.path} index={index} onOpen={onOpen} onHome={onHome} map={map} left={`${filled} de 16`} ratio={filled / 16}
          today={{ day, done: !!readCases().daily[day], open: onDaily }} />
      </Head>
      <div className="rs-layout">
        <div className="rs-heading">
          <h2>{done ? 'Cas resolt!' : 'Quina suma menteix?'}</h2>
          <p>De l’1 al 4, sense repetir cap número a cada fila, columna i zona de color.</p>
        </div>
        <div className="rs-frame">
          <div className="rs-grid" ref={grid} role="group" aria-label="Tauler del RemiSospita">
            {values.map((n, i) => {
              const fixed = i === p.given;
              const changed = base && (n !== base.values[i] || notes[i] !== base.notes[i]);
              const candidates = noteList(notes[i]);
              return (
                <button key={i} data-cell={i} data-zone={p.zones[i]} className="rs-cell"
                  data-repeat={repeats.includes(i) || undefined} data-tip={tip?.cells.includes(i) || undefined}
                  data-changed={(!done && changed) || undefined}
                  disabled={fixed || done} aria-pressed={!done && i === selected}
                  aria-label={`${coord(i)}, ${colors[p.zones[i]]}, ${n || 'buida'}${fixed ? ', fixa' : ''}${candidates.length ? ', notes ' + candidates.join(', ') : ''}`}
                  onKeyDown={event => keyboard(event, i)} onClick={() => select(i)} onFocus={() => select(i)}>
                  {fixed && <span className="rs-fixed" aria-hidden="true">◆</span>}
                  {n || <span className="rs-notes">{digits.map(d => <span key={d}>{candidates.includes(d) && d}</span>)}</span>}
                </button>
              );
            })}
            {p.sums.map(({ a, b, total }, i) => {
              // El centre de cada fitxa és a 12,5%, 37,5%, 62,5% o 87,5%.
              const pos: CSSProperties = {
                left: (a % 4 + b % 4 + 1) * 12.5 + '%',
                top: ((a >> 2) + (b >> 2) + 1) * 12.5 + '%',
              };
              return (
                <button key={i} className="rs-sum" style={pos} data-sum={i}
                  data-tip={tip?.sums.includes(i) || undefined} disabled={done}
                  aria-label={`Suma ${total} entre ${coord(a)} i ${coord(b)}`} aria-pressed={i === suspect}
                  onClick={() => act({ type: 'suspect', sum: i })}>
                  <span>{total}</span>
                </button>
              );
            })}
          </div>
        </div>
        <div className="rs-controls">
          {done && marked ? (
            <div className="rs-result">
              <strong>El {marked.total} era fals.</strong>
              <span>{values[marked.a]} + {values[marked.b]} = {values[marked.a] + values[marked.b]}</span>
              {daily && <div className="mj mj-tools"><button className="mj-gold" onClick={() => setShown(true)}>Mostra el resultat</button></div>}
            </div>
          ) : (
            <>
              <div className="rs-rack">
                {digits.map(n => (
                  <button key={n} aria-label={'Número ' + n} onClick={() => write(n)} disabled={selected < 0 || (pencil && !!values[selected])}>
                    {n}
                  </button>
                ))}
                <button aria-label="Esborra" onClick={() => write(0)} disabled={!values[selected] && !notes[selected]}><TrashIcon /></button>
              </div>
              <div className="rs-message" role="status" data-tip={!!tip || undefined}>{message}</div>
              <Tools onUndo={() => act({ type: 'undo' })} onReset={() => act({ type: 'reset' })} onHint={() => act({ type: 'hint' })}
                canUndo={game.history.length > 0} canHint hint={tip?.question ? 'Revela' : tip ? 'Tanca' : 'Pista'}>
                <button aria-pressed={pencil} onClick={() => { setPencil(!pencil); setTip(undefined); }}><PencilIcon /> Notes</button>
                {base ? <>
                  <button onClick={() => act({ type: 'discard' })}>Descarta</button>
                  <button className="mj-gold" onClick={() => act({ type: 'keep' })}><CheckIcon /> Conserva</button>
                </> : <button onClick={() => act({ type: 'try' })}>Prova</button>}
              </Tools>
            </>
          )}
        </div>
      </div>
      {index !== null && run.won && <LevelWin path={run.path} index={index} title="Cas resolt!" effort={run.play} map={map} onOpen={onOpen} onHome={onHome} />}
      {daily && done && marked && shown && <div className="mj-overlay">
        <ResultWindow section="remisospita" icon={<RemisospitaIcon />} kicker="RemiSospita" dialog="Resultat del RemiSospita"
          title="Repte del dia" subtitle={day.split('-').reverse().join('/')} figure={marked.total} unit="era falsa" headline="Cas resolt!"
          detail={`${values[marked.a]} + ${values[marked.b]} = ${values[marked.a] + values[marked.b]}`}
          stats={[{ label: 'Pistes', value: game.hints }, { label: 'Proves', value: game.trials },
            { label: 'Ratxa', value: plural(dayStreak([...Object.keys(readCases().daily), day], day).current, 'dia', 'dies') }]}
          actions={<>
            <NextLevel path={run.path} onOpen={onOpen} />
            <button onClick={() => setShown(false)}>Mira el tauler</button>
            <button onClick={onHome}>Inici</button>
          </>} />
      </div>}
      <HelpDialog box={help}>
        <p>Omple les 16 caselles. Cada fila, columna i color ha de tenir un 1, un 2, un 3 i un 4. La fitxa amb el diamant és fixa.</p>
        <p>Cada medalló suma les dues fitxes que toca. <strong>Un de sol menteix.</strong> Toca’l per ratllar-lo. El cas es resol quan el marques i tot el tauler quadra.</p>
        <div className="rs-example" aria-label="Un més tres fan quatre"><b>1</b><span>4</span><b>3</b></div>
        <p>Si un 4 diu la veritat, només hi caben l’1 i el 3. Dos 2 repetirien número a la mateixa línia.</p>
        <p>Amb «Notes» apunta candidats. Prem «Prova» abans de fer un assaig. «Descarta» recupera el tauler i les notes anteriors. «Conserva» manté els canvis.</p>
      </HelpDialog>
    </section>
  );
}
