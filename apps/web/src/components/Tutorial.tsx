import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Tile, TileColor } from '@remigi/core';
import { CloseButton, useEscapeToClose } from './CloseButton';
import { ColorShape, TileView } from './TileView';
import {
  ArrowIcon,
  BackIcon,
  BurstIcon,
  ChallengeIcon,
  CheckIcon,
  DailyIcon,
  DrawIcon,
  FallingIcon,
  FreePlayIcon,
  LeagueIcon,
  RemidokuIcon,
  TvIcon,
} from './icons';
import { safeStorage } from '../musica/useMusicPrefs';
import './Tutorial.css';

/** On es desa fins on has arribat del tutorial i si l'has acabat. */
export const TUTORIAL_KEY = 'remigi:tutorial';
const TUTORIAL_EVENT = 'remigi:tutorial';

export interface TutorialProgress {
  /** El darrer pas que has vist (0, la benvinguda). */
  step: number;
  /** L'has acabat almenys un cop. */
  done: boolean;
}

export function loadTutorial(store: Storage | null = safeStorage()): TutorialProgress {
  try {
    const raw = store?.getItem(TUTORIAL_KEY);
    const value = raw ? (JSON.parse(raw) as Partial<TutorialProgress>) : null;
    const step = Number(value?.step);
    return { step: Number.isFinite(step) ? Math.max(0, Math.min(STEP_COUNT - 1, Math.round(step))) : 0, done: value?.done === true };
  } catch {
    return { step: 0, done: false };
  }
}

function saveTutorial(progress: TutorialProgress) {
  try {
    safeStorage()?.setItem(TUTORIAL_KEY, JSON.stringify(progress));
  } catch {
    // Sense emmagatzematge, el tutorial torna a començar la propera vegada.
  }
  // El bàner de l'inici (que es queda muntat a sota) es posa al dia.
  window.dispatchEvent(new Event(TUTORIAL_EVENT));
}

/** Les maneres de jugar a què porta l'últim pas. */
export type TutorialMode = 'dia' | 'remidoku' | 'remicrack' | 'tretigis' | 'lliure' | 'repte' | 'lliga' | 'tv';

let uid = 0;
const t = (color: TileColor, value: number): Tile => ({ id: `tuto-${color}-${value}-${uid++}`, kind: 'number', color, value });
const joker = (): Tile => ({ id: `tuto-joker-${uid++}`, kind: 'joker' });

/** Una fitxa només per mirar, dins d'un altre botó (no pot ser un botó dins d'un botó). */
function StaticTile({ tile }: { tile: Tile }) {
  return (
    <span className={`tile ${tile.kind === 'joker' ? 'tile-joker' : `tile-${tile.color}`}`}>
      {tile.kind === 'joker' ? '★' : tile.value}
      {tile.kind === 'number' && <ColorShape color={tile.color} />}
    </span>
  );
}

/* ---------- Comprovacions dels exercicis ---------- */

type Verdict = { ok: boolean; message: string };

export function checkGroup(tiles: Tile[]): Verdict {
  const numbers = tiles.filter((tile) => tile.kind === 'number');
  const values = new Set(numbers.map((tile) => (tile.kind === 'number' ? tile.value : 0)));
  const colors = new Set(numbers.map((tile) => (tile.kind === 'number' ? tile.color : '')));
  if (values.size > 1) return { ok: false, message: 'Han de ser el mateix número.' };
  if (colors.size < numbers.length) return { ok: false, message: 'Cada fitxa ha de ser d’un color diferent.' };
  return { ok: true, message: 'Grup! Tres 7 de colors diferents.' };
}

export function checkRun(tiles: Tile[]): Verdict {
  const numbers = tiles.flatMap((tile) => (tile.kind === 'number' ? [tile] : []));
  if (new Set(numbers.map((tile) => tile.color)).size > 1) return { ok: false, message: 'Totes han de ser del mateix color.' };
  const values = numbers.map((tile) => tile.value).sort((a, b) => a - b);
  if (values.some((value, i) => i > 0 && value !== values[i - 1] + 1)) return { ok: false, message: 'Els números han d’anar seguits.' };
  return { ok: true, message: `Escala! ${values.join(' - ')} blau.` };
}

/** La primera combinació de tres fitxes del faristol que passa la comprovació. */
export function solutionOf(rack: Tile[], check: (tiles: Tile[]) => Verdict): string[] {
  for (let a = 0; a < rack.length; a++)
    for (let b = a + 1; b < rack.length; b++)
      for (let c = b + 1; c < rack.length; c++) {
        const trio = [rack[a], rack[b], rack[c]];
        if (check(trio).ok) return trio.map((tile) => tile.id);
      }
  return [];
}

/* ---------- Els passos ---------- */

interface StepProps {
  /** L'exercici del pas està resolt (o el pas no en té). */
  onSolved(): void;
  solved: boolean;
}

/**
 * Un exercici de triar fitxes del faristol: les que toques pugen a la taula;
 * amb tres, es comprova la jugada. Si no és vàlida, tremolen i tornen avall.
 */
function PickPuzzle({ rack, check, onSolved, solved }: StepProps & { rack: Tile[]; check(tiles: Tile[]): Verdict }) {
  /* Si ja l'havies resolt (tornes enrere), surt resolt. */
  const [picked, setPicked] = useState<string[]>(() => (solved ? solutionOf(rack, check) : []));
  const [verdict, setVerdict] = useState<Verdict | null>(() => (solved ? check(solutionOf(rack, check).map((id) => rack.find((tile) => tile.id === id)!)) : null));
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const pick = (id: string) => {
    if (solved || verdict) return;
    const next = picked.includes(id) ? picked.filter((p) => p !== id) : [...picked, id];
    setPicked(next);
    if (next.length < 3) return;
    const result = check(next.map((p) => rack.find((tile) => tile.id === p)!));
    setVerdict(result);
    if (result.ok) onSolved();
    else
      timer.current = window.setTimeout(() => {
        setPicked([]);
        setVerdict(null);
      }, 1300);
  };

  const onBoard = picked.map((id) => rack.find((tile) => tile.id === id)!);
  return (
    <div className="tuto-exercici">
      <div className={`tuto-taula${verdict ? (verdict.ok ? ' be' : ' malament') : ''}`} aria-live="polite">
        <div className="tuto-jugada">
          {onBoard.map((tile) => (
            <TileView key={tile.id} tile={tile} onClick={solved ? undefined : () => pick(tile.id)} />
          ))}
          {Array.from({ length: Math.max(0, 3 - onBoard.length) }, (_, i) => (
            <span key={i} className="tuto-forat" aria-hidden="true" />
          ))}
        </div>
        {verdict && (
          <p className="tuto-veredicte" role="status">
            {verdict.ok && <CheckIcon />}
            {verdict.message}
          </p>
        )}
      </div>
      <div className="tuto-faristol" role="group" aria-label="El teu faristol">
        {rack.map((tile) =>
          picked.includes(tile.id) ? (
            <span key={tile.id} className="tuto-forat petit" aria-hidden="true" />
          ) : (
            <TileView key={tile.id} tile={tile} onClick={solved ? undefined : () => pick(tile.id)} />
          ),
        )}
      </div>
    </div>
  );
}

/** La sortida: de tres jugades, quina et deixa obrir. */
function OpeningChoice({ onSolved, solved }: StepProps) {
  const options = useMemo(
    () => [
      { id: 'a', tiles: [t('orange', 3), t('orange', 4), t('orange', 5)], ok: false, note: 'És una escala, però només suma 12.' },
      { id: 'b', tiles: [t('red', 10), t('blue', 10), t('black', 10)], ok: true, note: '10 + 10 + 10 = 30. Ja pots obrir!' },
      { id: 'c', tiles: [t('red', 6), t('blue', 12), t('black', 12)], ok: false, note: 'Suma 30, però no és ni grup ni escala.' },
    ],
    [],
  );
  const [chosen, setChosen] = useState<string | null>(solved ? 'b' : null);
  const current = options.find((option) => option.id === chosen);
  return (
    <div className="tuto-exercici">
      <div className="tuto-opcions" role="group" aria-label="Tria la jugada">
        {options.map((option) => (
          <button
            key={option.id}
            type="button"
            className={`tuto-opcio${chosen === option.id ? (option.ok ? ' be' : ' malament') : ''}`}
            aria-pressed={chosen === option.id}
            onClick={() => {
              setChosen(option.id);
              if (option.ok) onSolved();
            }}
          >
            <span className="tuto-opcio-fitxes" aria-hidden="true">
              {option.tiles.map((tile) => (
                <StaticTile key={tile.id} tile={tile} />
              ))}
            </span>
            <span className="tuto-opcio-suma">
              {option.tiles.reduce((sum, tile) => sum + (tile.kind === 'number' ? tile.value : 0), 0)} punts
            </span>
          </button>
        ))}
      </div>
      {current && (
        <p className={`tuto-veredicte sol${current.ok ? ' be' : ' malament'}`} role="status">
          {current.ok && <CheckIcon />}
          {current.note}
        </p>
      )}
    </div>
  );
}

/** El comodí: toca'l i es gira per dir de quina fitxa fa. */
function JokerReveal({ onSolved, solved }: StepProps) {
  const tiles = useMemo(() => [t('blue', 9), t('blue', 10)], []);
  const star = useMemo(joker, []);
  const eleven = useMemo(() => t('blue', 11), []);
  const [shown, setShown] = useState(solved);
  return (
    <div className="tuto-exercici">
      <div className={`tuto-taula${shown ? ' be' : ''}`}>
        <div className="tuto-jugada">
          {tiles.map((tile) => (
            <TileView key={tile.id} tile={tile} />
          ))}
          <button
            type="button"
            className={`tuto-gira${shown ? ' girada' : ''}`}
            aria-label={shown ? 'El comodí fa d’11 blau' : 'Toca el comodí'}
            onClick={() => {
              setShown(true);
              onSolved();
            }}
          >
            <span className="tuto-gira-cara davant" aria-hidden="true">
              <StaticTile tile={star} />
            </span>
            <span className="tuto-gira-cara darrere" aria-hidden="true">
              <StaticTile tile={eleven} />
            </span>
          </button>
        </div>
        <p className="tuto-veredicte" role="status">
          {shown ? (
            <>
              <CheckIcon />
              Fa d’11 blau: 9 + 10 + 11 = 30
            </>
          ) : (
            <span className="tuto-pista">Toca la fitxa de l’estrella ☝</span>
          )}
        </p>
      </div>
    </div>
  );
}

/** El torn: el botó Avança roba una fitxa si no n'has posat cap. */
function TurnDemo({ onSolved, solved }: StepProps) {
  const rack = useMemo(() => [t('red', 2), t('black', 8), t('orange', 11)], []);
  const extra = useMemo(() => t('blue', 5), []);
  const [drawn, setDrawn] = useState(solved);
  return (
    <div className="tuto-exercici">
      <div className="tuto-torn">
        <div className="tuto-torn-cas">
          <span className="tuto-torn-icona be" aria-hidden="true">
            <CheckIcon />
          </span>
          <span>
            <strong>Has posat fitxes?</strong> Avança comprova la jugada.
          </span>
        </div>
        <div className="tuto-torn-cas">
          <span className="tuto-torn-icona" aria-hidden="true">
            <DrawIcon />
          </span>
          <span>
            <strong>Cap?</strong> Avança roba una fitxa i passa el torn.
          </span>
        </div>
      </div>
      <div className="tuto-faristol" role="group" aria-label="El teu faristol">
        {rack.map((tile) => (
          <TileView key={tile.id} tile={tile} />
        ))}
        {drawn && (
          <span className="tuto-robada">
            <TileView tile={extra} drawn />
          </span>
        )}
      </div>
      <button
        type="button"
        className="tuto-avanca"
        disabled={drawn}
        onClick={() => {
          setDrawn(true);
          onSolved();
        }}
      >
        <ArrowIcon />
        Avança
      </button>
    </div>
  );
}

const MODES: { key: TutorialMode; name: string; text: string; icon: ReactNode }[] = [
  { key: 'dia', name: 'Partida del dia', text: 'La mateixa per a tothom. Guanya qui ho fa en menys jugades.', icon: <DailyIcon /> },
  { key: 'remidoku', name: 'RemiDoku', text: 'Trencaclosques diari: posa cada fitxa al seu lloc.', icon: <RemidokuIcon /> },
  { key: 'remicrack', name: 'RemiCrack', text: 'Nivells i capítols: fes trios i escales al tauler.', icon: <BurstIcon /> },
  { key: 'tretigis', name: 'Tretigis', text: 'Les fitxes cauen: fes jugades abans que s’ompli.', icon: <FallingIcon /> },
  { key: 'lliure', name: 'Joc lliure', text: 'La partida de sempre, contra rivals al teu nivell.', icon: <FreePlayIcon /> },
  { key: 'repte', name: 'Repte', text: 'Unes quantes partides seguides: suma punts.', icon: <ChallengeIcon /> },
  { key: 'lliga', name: 'Lliga', text: 'Del poble al món: puja de divisió jornada a jornada.', icon: <LeagueIcon /> },
  { key: 'tv', name: 'Remigi TV', text: 'Torna a veure les teves partides, comentades.', icon: <TvIcon /> },
];

function ModesStep({ onMode }: { onMode?(mode: TutorialMode): void }) {
  return (
    <ul className="tuto-modes">
      {MODES.map((mode) => (
        <li key={mode.key}>
          <button type="button" className={`tuto-mode tuto-mode-${mode.key}`} onClick={() => onMode?.(mode.key)} disabled={!onMode}>
            <span className="tuto-mode-icona" aria-hidden="true">
              {mode.icon}
            </span>
            <span className="tuto-mode-text">
              <strong>{mode.name}</strong>
              <small>{mode.text}</small>
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}

/** La benvinguda: el faristol que deixa anar tres fitxes a la taula. */
function Welcome() {
  const tiles = useMemo(() => [t('red', 5), t('blue', 6), t('black', 7)], []);
  return (
    <div className="tuto-exercici">
      <div className="tuto-taula">
        <div className="tuto-jugada tuto-cau">
          {tiles.map((tile) => (
            <TileView key={tile.id} tile={tile} />
          ))}
        </div>
      </div>
      <ul className="tuto-claus">
        <li>
          <span aria-hidden="true">1</span>Fitxes de l’1 al 13, en quatre colors, i dos comodins.
        </li>
        <li>
          <span aria-hidden="true">2</span>Baixa-les a la taula en jugades de 3 o més.
        </li>
        <li>
          <span aria-hidden="true">3</span>Guanya qui es queda sense fitxes.
        </li>
      </ul>
    </div>
  );
}

interface StepDef {
  title: string;
  text: string;
  /** Hi ha exercici: el botó diu «Salta» fins que es resol. */
  task?: boolean;
  render(props: StepProps & { onMode?(mode: TutorialMode): void }): ReactNode;
}

/* Els faristols dels exercicis: fixos, perquè les fitxes no canviïn d'identitat a cada repintat. */
const GROUP_RACK = [t('red', 7), t('blue', 5), t('blue', 7), t('red', 9), t('black', 7)];
const RUN_RACK = [t('blue', 4), t('red', 6), t('blue', 8), t('blue', 5), t('blue', 6)];

const STEPS: StepDef[] = [
  { title: 'Benvingut al Remigi', text: 'Un joc de fitxes de la família del rummy. En un minut l’aprens.', render: () => <Welcome /> },
  {
    title: 'El grup',
    text: 'El mateix número en colors diferents. Toca els tres 7 que en fan un.',
    task: true,
    render: (p) => <PickPuzzle {...p} rack={GROUP_RACK} check={checkGroup} />,
  },
  {
    title: 'L’escala',
    text: 'Números seguits del mateix color. Toca tres fitxes blaves seguides.',
    task: true,
    render: (p) => <PickPuzzle {...p} rack={RUN_RACK} check={checkRun} />,
  },
  {
    title: 'La sortida: 30 punts',
    text: 'La primera vegada, les jugades que baixes han de sumar 30 o més. Quina et deixa obrir?',
    task: true,
    render: (p) => <OpeningChoice {...p} />,
  },
  {
    title: 'El comodí',
    text: 'Fa de la fitxa que falta i val el seu número. Si te’l quedes a la mà, resta 30.',
    task: true,
    render: (p) => <JokerReveal {...p} />,
  },
  {
    title: 'El teu torn',
    text: 'Un cop has obert, pots allargar i remenar les jugades de la taula. Per acabar, un sol botó.',
    task: true,
    render: (p) => <TurnDemo {...p} />,
  },
  {
    title: 'Maneres de jugar',
    text: 'Les mateixes fitxes, vuit jocs. Toca’n un per començar.',
    render: (p) => <ModesStep onMode={p.onMode} />,
  },
];

export const STEP_COUNT = STEPS.length;

interface Props {
  onClose(): void;
  /** Obre una manera de jugar (l'últim pas). */
  onMode?(mode: TutorialMode): void;
}

/**
 * El tutorial de com es juga: una finestra amb passos curts i visuals, on les
 * regles es proven tocant fitxes (fer un grup, una escala, triar la sortida,
 * girar el comodí i prémer Avança) i, al final, les maneres de jugar. Recorda
 * fins on has arribat; les regles completes continuen a «Com es juga al
 * Remigi», a peu de l'inici.
 */
export function Tutorial({ onClose, onMode }: Props) {
  const [progress] = useState(loadTutorial);
  const [step, setStep] = useState(() => (progress.done ? 0 : progress.step));
  const [solved, setSolved] = useState<Set<number>>(() => new Set());
  const dialog = useRef<HTMLDivElement>(null);
  useEscapeToClose(onClose);

  const def = STEPS[step];
  const last = step === STEPS.length - 1;
  const done = solved.has(step);

  useEffect(() => {
    saveTutorial({ step, done: progress.done || last });
    dialog.current?.querySelector<HTMLElement>('.tuto-titol')?.focus();
  }, [step, last, progress.done]);

  const go = (next: number) => setStep(Math.max(0, Math.min(STEPS.length - 1, next)));
  const markSolved = () => setSolved((prev) => new Set(prev).add(step));

  return (
    <>
      <div className="tuto-fons" aria-hidden="true" onClick={onClose} />
      <div className="tuto" role="dialog" aria-modal="true" aria-labelledby="tuto-titol" ref={dialog}>
        <div className="tuto-cap">
          <ol className="tuto-passos" aria-label={`Pas ${step + 1} de ${STEPS.length}`}>
            {STEPS.map((s, i) => (
              <li key={s.title}>
                <button
                  type="button"
                  className={i === step ? 'actiu' : i < step || solved.has(i) ? 'fet' : ''}
                  aria-label={`Pas ${i + 1}: ${s.title}`}
                  aria-current={i === step ? 'step' : undefined}
                  onClick={() => go(i)}
                />
              </li>
            ))}
          </ol>
          <CloseButton onClose={onClose} label="Tanca el tutorial" />
        </div>
        <p className="tuto-kicker">
          Com es juga · {step + 1}/{STEPS.length}
        </p>
        <h2 id="tuto-titol" className="tuto-titol" tabIndex={-1}>
          {def.title}
        </h2>
        <p className="tuto-text">{def.text}</p>
        <div className="tuto-escena" key={step}>
          {def.render({ onSolved: markSolved, solved: done, onMode })}
        </div>
        <div className="tuto-peu">
          <button type="button" className="secondary tuto-enrere" onClick={() => go(step - 1)} disabled={step === 0} aria-label="Pas anterior">
            <BackIcon />
          </button>
          {last ? (
            <button type="button" className="tuto-seguent" onClick={onClose}>
              Fet!
              <CheckIcon />
            </button>
          ) : (
            <button
              type="button"
              className={def.task && !done ? 'secondary tuto-seguent' : 'tuto-seguent'}
              onClick={() => go(step + 1)}
            >
              {step === 0 ? 'Comença' : def.task && !done ? 'Salta' : 'Següent'}
              <ArrowIcon />
            </button>
          )}
        </div>
      </div>
    </>
  );
}

/**
 * El bàner del tutorial a l'inici: petit, amb una jugada en miniatura on la
 * tercera fitxa entra al seu lloc. Diu fins on has arribat; un cop acabat,
 * convida a repassar.
 */
export function TutorialBanner({ onOpen }: { onOpen(): void }) {
  const [progress, setProgress] = useState(loadTutorial);
  useEffect(() => {
    const update = () => setProgress(loadTutorial());
    window.addEventListener(TUTORIAL_EVENT, update);
    return () => window.removeEventListener(TUTORIAL_EVENT, update);
  }, []);
  const started = !progress.done && progress.step > 0;
  const title = progress.done ? 'Repassa com es juga' : started ? 'Continua el tutorial' : 'Aprèn a jugar en 1 minut';
  const sub = progress.done
    ? 'Les regles tocant fitxes i les 8 maneres de jugar'
    : started
      ? `Pas ${progress.step + 1} de ${STEP_COUNT}`
      : `${STEP_COUNT} passos curts, tocant fitxes`;
  return (
    <button type="button" className="tuto-baner" onClick={onOpen} aria-label={`Com es juga: ${title}`}>
      <span className="tuto-baner-mini" aria-hidden="true">
        <span className="tile tile-red">7</span>
        <span className="tile tile-blue">7</span>
        <span className="tile tile-black">7</span>
      </span>
      <span className="tuto-baner-text">
        <span className="tuto-baner-kicker">Com es juga</span>
        <strong>{title}</strong>
        <small>{sub}</small>
        {started && (
          <span className="tuto-baner-progres" aria-hidden="true">
            <span style={{ width: `${((progress.step + 1) / STEP_COUNT) * 100}%` }} />
          </span>
        )}
      </span>
      <span className="tuto-baner-cta" aria-hidden="true">
        <span>{progress.done ? 'Obre' : started ? 'Continua' : 'Comença'}</span>
        <ArrowIcon />
      </span>
    </button>
  );
}
