import { useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react';
import { BackIcon, CheckIcon, DausIcon, HelpIcon, HintIcon, PencilIcon, ResetIcon, TrashIcon, UndoIcon } from '../components/icons';
import { dayKey, msUntilNextDay } from '../dia/daily';
import { digits, duplicates, generate, hint, solved, type Hint } from '../remisospita/puzzle';
import { recordCase } from '../remisospita/progress';
import { load, play, save, start } from '../remisospita/game';
import './Remisospita.css';

const colors = ['vermell', 'blau', 'groc', 'negre'];
const coord = (i: number) => `${'ABCD'[i % 4]}${1 + (i >> 2)}`;
const noteList = (mask: number) => digits.filter(n => mask & (1 << (n - 1)));

interface Props { onHome?(): void }

export function RemisospitaScreen({ onHome }: Props) {
  const [day, setDay] = useState(dayKey);
  const [practice, setPractice] = useState('');
  useEffect(() => {
    let timer: number;
    function refresh() {
      window.clearTimeout(timer);
      setDay(dayKey());
      timer = window.setTimeout(refresh, Math.min(msUntilNextDay() + 50, 60_000));
    }
    refresh();
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, []);
  return <Case key={practice || day} day={day} practice={practice} onHome={onHome}
    roll={() => setPractice('dau-' + Math.random())} today={() => setPractice('')} />;
}

function Case({ day, practice, onHome, roll, today }: Props & {
  day: string; practice: string; roll(): void; today(): void;
}) {
  const seed = practice || day;
  const p = useMemo(() => generate(seed), [seed]);
  const [game, setGame] = useState(() => practice ? start(p) : load(day, p));
  const { current, base } = game;
  const { values, notes, suspect } = current;
  const [selected, select] = useState(() => values.indexOf(0));
  const [pencil, setPencil] = useState(false);
  const [tip, setTip] = useState<Hint>();
  const help = useRef<HTMLDialogElement>(null);
  const grid = useRef<HTMLDivElement>(null);
  const repeats = duplicates(p, values);
  const done = solved(p, values, suspect);
  const full = !values.includes(0);
  const marked = suspect === null ? null : p.sums[suspect];
  const date = day.slice(8) + '/' + day.slice(5, 7);

  useEffect(() => {
    if (!practice) save(day, game);
    if (done) recordCase(day, practice, game);
  }, [day, done, game, practice]);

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
    setGame(g => play(p, g, action));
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
      <header className="rs-top">
        {onHome && <button onClick={onHome} aria-label="Inici"><BackIcon /></button>}
        <h1>Remi<span>Sospita</span></h1>
        <button onClick={() => help.current?.showModal()} aria-label="Com es juga"><HelpIcon /></button>
        <button className="rs-dice" onClick={roll} aria-label="Tauler a l’atzar"><DausIcon /></button>
      </header>
      <div className="rs-layout">
        <div className="rs-heading">
          <div className="rs-case">
            {practice ? 'Cas a l’atzar' : 'Cas del dia · ' + date}
            {practice && <button onClick={today}>Torna a avui</button>}
          </div>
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
            <div className="rs-result" role="status">
              <strong>El {marked.total} era fals.</strong>
              <span>{values[marked.a]} + {values[marked.b]} = {values[marked.a] + values[marked.b]}</span>
              <p>{game.trials === 1 ? '1 hipòtesi' : game.trials + ' hipòtesis'} · {game.hints === 1 ? '1 pista' : game.hints + ' pistes'}</p>
              <button onClick={roll}><DausIcon /> Un altre cas</button>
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
              <div className="rs-tools">
                <button disabled={!game.history.length} onClick={() => act({ type: 'undo' })}><UndoIcon /> Desfés</button>
                <button aria-pressed={pencil} onClick={() => { setPencil(!pencil); setTip(undefined); }}><PencilIcon /> Notes</button>
                <button onClick={() => act({ type: 'hint' })}><HintIcon /> {tip?.question ? 'Revela' : tip ? 'Tanca' : 'Pista'}</button>
              </div>
              <div className="rs-actions">
                {base ? <>
                  <button onClick={() => act({ type: 'discard' })}>Descarta</button>
                  <button onClick={() => act({ type: 'keep' })}><CheckIcon /> Conserva</button>
                </> : <button onClick={() => act({ type: 'try' })}>Prova una hipòtesi</button>}
              </div>
              <div className="rs-message" role="status" data-tip={!!tip || undefined}>{message}</div>
            </>
          )}
        </div>
      </div>
      <dialog ref={help} aria-labelledby="rs-how">
        <h2 id="rs-how">Com es juga</h2>
        <p>Omple les 16 caselles. Cada fila, columna i color ha de tenir un 1, un 2, un 3 i un 4. La fitxa amb el diamant és fixa.</p>
        <p>Cada medalló suma les dues fitxes que toca. <strong>Un de sol menteix.</strong> Toca’l per ratllar-lo. El cas es resol quan el marques i tot el tauler quadra.</p>
        <div className="rs-example" aria-label="Un més tres fan quatre"><b>1</b><span>4</span><b>3</b></div>
        <p>Si un 4 diu la veritat, només hi caben l’1 i el 3. Dos 2 repetirien número a la mateixa línia.</p>
        <p>Amb «Notes» apunta candidats. Prem «Prova una hipòtesi» abans de fer un assaig. «Descarta» recupera el tauler i les notes anteriors. «Conserva» manté els canvis.</p>
        <form method="dialog">
          {!done && <button type="button" onClick={() => { act({ type: 'reset' }); help.current?.close(); }}><ResetIcon /> Reinicia</button>}
          <button>Entesos</button>
        </form>
      </dialog>
    </section>
  );
}
