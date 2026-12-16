import { useEffect, useState } from 'react';
import { MAX_TRIES, RULES, formatDuration, tileHints, type Hint, type RulesVersion } from '../remicodi/codi';
import { dailyStats, exportHistory, randomStats, shareDate, type RemicodiStore } from '../remicodi/desat';
import { CodeTile, Distribution, HINT_CLASS, HINT_LABEL, HintSample, Modal, tileLabel } from './RemicodiPeces';

/*
 * L'exemple de «Com es juga», amb un faristol fictici: 1 vermell, 2 blau,
 * 1 lila i 2 negre. L'intent 1 vermell, 1 lila, 2 groc, 2 negre dona marc
 * verd al 1 vermell i al 2 negre (al seu lloc), blau al 1 lila (hi és, però en
 * un altre lloc) i vermell al 2 groc (no hi és). Els marcs es calculen amb el
 * mateix motor del joc (i una prova ho comprova).
 */
export const EXAMPLE_SECRET = [0, 6, 4, 8] as const;
export const EXAMPLE_GUESS = [0, 4, 7, 8] as const;

/**
 * Els passos de l'exemple: els tres marcs, d'un en un; copiar un intent o
 * posar-hi les verdes; i el consell per quan ja en tens tres al lloc.
 */
const STEPS: readonly { pos: number | 'copia' | 'consell' | null; text: string }[] = [
  { pos: null, text: 'Proves quatre fitxes i, en validar, cada una rep un marc.' },
  { pos: 0, text: 'Marc verd: la fitxa és al seu lloc.' },
  { pos: 1, text: 'Marc blau: l’oponent la té, però en un altre lloc.' },
  { pos: 2, text: 'Marc vermell: l’oponent no la té.' },
  { pos: 'copia', text: 'Toca un intent anterior per copiar-lo, o ✓ per posar a la fila només les verdes.' },
  { pos: 'consell', text: 'Consell: amb tres al lloc, no busquis la quarta d’una en una. Aparta-les i juga quatre fitxes noves alhora: sabràs quina falta.' },
];

/** Quants marcs de l'intent es veuen a cada pas de l'exemple (dels passos de copiar en endavant, tots). */
const shownAt = (step: number) => (typeof STEPS[step].pos === 'string' ? 4 : step);

/**
 * L'exemple de les regles de 15 fitxes (els tresos hi entren), amb el faristol
 * amagat 1 vermell, 2 blau, 3 groc i 1 negre. Una partida de quatre intents:
 * dues blaves, tres verdes, l'excepció de les tres (es deixa fora el 3 groc,
 * verd, per provar dues fitxes noves) i la victòria. Cada intent compleix la
 * regla de deducció (una prova ho comprova amb el motor del joc).
 */
export const EXAMPLE3_SECRET = [0, 6, 12, 3] as const;
export const EXAMPLE3_GUESSES = [
  [6, 0, 4, 8],
  [0, 6, 12, 14],
  [0, 6, 9, 3],
  [0, 6, 12, 3],
] as const;

/** Els passos: quants intents es veuen, quants marcs té l'últim i quina fitxa s'explica. */
const STEPS3: readonly { rows: number; marks: number; focus?: [number, number]; text: string }[] = [
  { rows: 1, marks: 0, text: 'Proves quatre fitxes i, en validar, cada una rep un marc.' },
  { rows: 1, marks: 4, focus: [0, 0], text: 'Marc blau: l’oponent la té en un altre lloc. Ja no pot tornar a aquesta casella.' },
  { rows: 1, marks: 4, focus: [0, 2], text: 'Marc vermell: l’oponent no la té. Queda descartada.' },
  { rows: 2, marks: 4, focus: [1, 0], text: 'Les blaves i les verdes són descobertes: la fila següent les ha de portar. Marc verd: al seu lloc.' },
  { rows: 3, marks: 4, focus: [2, 2], text: 'Excepció: amb tres descobertes en pots deixar una fora, encara que sigui verda, per provar dues fitxes noves.' },
  { rows: 4, marks: 4, text: 'Amb les quatre descobertes, només cal encertar-ne l’ordre.' },
];

/** «Com es juga»: segons les regles de la partida (les de 15 fitxes o les de 10). */
export function HowToPlay({ rules, onClose }: { rules: RulesVersion; onClose(): void }) {
  return rules === 3 ? <HowToPlay3 onClose={onClose} /> : <HowToPlayClassic onClose={onClose} />;
}

function useSteps(count: number) {
  const [step, setStep] = useState(0);
  const [auto, setAuto] = useState(() => !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  useEffect(() => {
    if (!auto) return;
    const timer = window.setInterval(() => setStep((s) => (s + 1) % count), 3200);
    return () => window.clearInterval(timer);
  }, [auto, count]);
  const go = (i: number) => {
    setAuto(false);
    setStep(i);
  };
  return [step, go] as const;
}

function StepDots({ count, step, onStep }: { count: number; step: number; onStep(i: number): void }) {
  return (
    <div className="cd-exemple-passos">
      {Array.from({ length: count }, (_, i) => (
        <button key={i} type="button" aria-label={`Pas ${i + 1} de l’exemple`} aria-current={i === step ? 'step' : undefined} onClick={() => onStep(i)} />
      ))}
    </div>
  );
}

/** «Com es juga» de les regles de 15 fitxes, amb la regla de les descobertes i l'excepció de les tres. */
function HowToPlay3({ onClose }: { onClose(): void }) {
  const [step, go] = useSteps(STEPS3.length);
  const current = STEPS3[step];
  const tiles = RULES[3].tiles;
  return (
    <Modal label="Com es juga" onClose={onClose} className="cd-ajuda">
      <h3>Com es juga</h3>
      <p className="cd-ajuda-intro">
        L’oponent amaga <strong>4 fitxes</strong> de les {tiles} del teu faristol (cinc colors, de l’1 al 3), sense repetir-ne cap.
        Endevina quines són i en quin ordre en <strong>{MAX_TRIES} intents</strong>.
      </p>
      <div className="cd-exemple" data-pas={step}>
        <div className="cd-exemple-fila">
          <span className="cd-exemple-nom">Amagat</span>
          {EXAMPLE3_SECRET.map((id, i) => (
            <span key={i} className="cd-exemple-casella">
              <CodeTile id={id} />
            </span>
          ))}
        </div>
        {EXAMPLE3_GUESSES.slice(0, current.rows).map((guess, r) => {
          const hints = tileHints(EXAMPLE3_SECRET, guess);
          const marked = r < current.rows - 1 ? 4 : current.marks;
          return (
            <div key={r} className="cd-exemple-fila">
              <span className="cd-exemple-nom">Intent {r + 1}</span>
              {guess.map((id, i) => (
                <span
                  key={i}
                  className={['cd-exemple-casella', i < marked && `cd-marc ${HINT_CLASS[hints[i]]}`, current.focus?.[0] === r && current.focus[1] === i && 'focus']
                    .filter(Boolean)
                    .join(' ')}
                  aria-label={i < marked ? `${tileLabel(id)}: ${HINT_LABEL[hints[i]]}` : tileLabel(id)}
                >
                  <CodeTile id={id} />
                </span>
              ))}
            </div>
          );
        })}
        <p className="cd-exemple-text" aria-live="polite">
          {current.text}
        </p>
        <StepDots count={STEPS3.length} step={step} onStep={go} />
      </div>
      <ul className="cd-llegenda">
        <li><HintSample hint="green" /> Al seu lloc</li>
        <li><HintSample hint="blue" /> En un altre lloc</li>
        <li><HintSample hint="red" /> No hi és</li>
      </ul>
      <ul className="cd-regles">
        <li>
          Les fitxes que han tingut marc verd o blau són <strong>descobertes</strong> i la fila següent les ha de portar: amb una, la
          descoberta i tres de noves; amb dues, les dues i dues de noves; amb quatre, les quatre en l’ordre bo.
        </li>
        <li>
          Amb <strong>tres</strong>, n’hi pots deixar una fora, encara que sigui verda, i provar dues fitxes noves (o fer servir les tres i
          una de nova). A l’exemple, l’intent 3 aparta el 3 groc i prova el 2 lila i l’1 negre. Si només queda una fitxa nova, cal fer
          servir les tres.
        </li>
        <li>Una verda només pot anar a la seva casella i una blava no pot tornar on ja ha estat blava. Les vermelles queden descartades i s’enfosqueixen al faristol.</li>
        <li>En validar, la fila següent ja porta les verdes al seu lloc. Amb tres descobertes les pots treure i tornar a posar.</li>
        <li>Toca una fitxa per posar-la a la fila, o tria abans la casella. Arrossega-les per moure-les o intercanviar-les; toca-les a la fila per treure-les. Toca un intent anterior per copiar-lo, o ✓ per posar-hi les verdes.</li>
        <li>Al faristol, ✓ marca les verdes, ↔ les blaves i un punt les fitxes que encara no has provat. Mantén premuda una fitxa (o activa «Anota») per fer-hi les teves marques.</li>
        <li>Una fila que no compleix les regles, o ja provada, no gasta cap intent: un missatge t’explica què falta.</li>
        <li>Hi ha un sol repte al dia, igual per a tothom, i és el que puntua a la classificació. Després, el dau et dona partides a l’atzar, amb les mateixes regles i sense classificació.</li>
      </ul>
      <button type="button" className="cd-ajuda-som-hi" onClick={onClose}>
        Som-hi!
      </button>
    </Modal>
  );
}

/** «Com es juga» de les regles de 10 fitxes: l'exemple animat (pas a pas, o tot de cop amb moviment reduït) i les regles en poques línies. */
function HowToPlayClassic({ onClose }: { onClose(): void }) {
  const [step, setStep] = useState(0);
  const [auto, setAuto] = useState(() => !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  useEffect(() => {
    if (!auto) return;
    const timer = window.setInterval(() => setStep((s) => (s + 1) % STEPS.length), 2800);
    return () => window.clearInterval(timer);
  }, [auto]);
  const hints = tileHints(EXAMPLE_SECRET, EXAMPLE_GUESS);
  const current = STEPS[step];
  const focus = typeof current.pos === 'number' ? current.pos : null;
  const focusHint: Hint | null = focus === null ? null : hints[focus];
  return (
    <Modal label="Com es juga" onClose={onClose} className="cd-ajuda">
      <h3>Com es juga</h3>
      <p className="cd-ajuda-intro">
        L’oponent amaga <strong>4 fitxes</strong> de les {RULES[2].tiles} del teu faristol (cinc colors, amb el lila, i l’1 i el 2), sense
        repetir-ne cap. Endevina quines són i en quin ordre en <strong>{MAX_TRIES} intents</strong>.
      </p>
      <div className="cd-exemple" data-pas={step}>
        <div className="cd-exemple-fila">
          <span className="cd-exemple-nom">Amagat</span>
          {EXAMPLE_SECRET.map((id, i) => (
            <span key={i} className={['cd-exemple-casella', focus !== null && focusHint !== 'red' && id === EXAMPLE_GUESS[focus] && 'focus'].filter(Boolean).join(' ')}>
              <CodeTile id={id} />
            </span>
          ))}
        </div>
        <div className={['cd-exemple-fila', current.pos === 'copia' && 'copia'].filter(Boolean).join(' ')}>
          <span className="cd-exemple-nom">Intent</span>
          {EXAMPLE_GUESS.map((id, i) => (
            <span
              key={i}
              className={['cd-exemple-casella', i < shownAt(step) && `cd-marc ${HINT_CLASS[hints[i]]}`, focus === i && 'focus'].filter(Boolean).join(' ')}
              aria-label={i < shownAt(step) ? `${tileLabel(id)}: ${HINT_LABEL[hints[i]]}` : tileLabel(id)}
            >
              <CodeTile id={id} />
            </span>
          ))}
        </div>
        <p className="cd-exemple-text" aria-live="polite">
          {current.text}
        </p>
        <div className="cd-exemple-passos">
          {STEPS.map((_, i) => (
            <button
              key={i}
              type="button"
              aria-label={`Pas ${i + 1} de l’exemple`}
              aria-current={i === step ? 'step' : undefined}
              onClick={() => {
                setAuto(false);
                setStep(i);
              }}
            />
          ))}
        </div>
      </div>
      <ul className="cd-llegenda">
        <li><HintSample hint="green" /> Al seu lloc</li>
        <li><HintSample hint="blue" /> En un altre lloc</li>
        <li><HintSample hint="red" /> No hi és</li>
      </ul>
      <ul className="cd-regles">
        <li>Toca una fitxa per posar-la a la primera casella lliure, o tria abans la casella. Arrossega-les per moure-les o intercanviar-les; toca-les a la fila per treure-les.</li>
        <li>Toca un intent anterior per copiar-lo a la fila i modificar-lo. El botó ✓ al costat de la fila hi posa només les fitxes que ja són al seu lloc.</li>
        <li>Quan en tens tres al lloc, buscar la quarta d’una en una pot gastar molts intents. Sovint és millor apartar-les i jugar quatre fitxes noves alhora: la que s’encengui és la que falta.</li>
        <li>Mantén premuda una fitxa del faristol (o activa «Anota») per marcar-la com a descartada o probable. Les marques només t’ajuden a recordar i es conserven tota la partida.</li>
        <li>Valida quan la fila sigui completa. Una combinació ja provada no gasta cap intent.</li>
        <li>Hi ha un sol repte al dia, igual per a tothom, i és el que puntua a la classificació: passa davant qui fa menys intents i, amb els mateixos, menys temps. Després, el dau et dona partides a l’atzar, sense classificació.</li>
      </ul>
      <button type="button" className="cd-ajuda-som-hi" onClick={onClose}>
        Som-hi!
      </button>
    </Modal>
  );
}

/** Les estadístiques (repte del dia i partides a l'atzar, separades) i l'historial exportable. */
export function StatsDialog({ store, today, onClose }: { store: RemicodiStore; today: string; onClose(): void }) {
  const daily = dailyStats(store.daily, today, store.previous);
  const random = randomStats(store.random);
  return (
    <Modal label="Estadístiques i historial" onClose={onClose} className="cd-estadistiques">
      <h3>Repte del dia</h3>
      <dl className="cd-xifres">
        <div><dt>Jugades</dt><dd>{daily.played}</dd></div>
        <div><dt>Victòries</dt><dd>{daily.winRate} %</dd></div>
        <div><dt>Ratxa</dt><dd>{daily.current}</dd></div>
        <div><dt>Millor ratxa</dt><dd>{daily.best}</dd></div>
      </dl>
      <Distribution dist={daily.dist} />
      <h3>Partides a l’atzar</h3>
      <dl className="cd-xifres">
        <div><dt>Jugades</dt><dd>{random.played}</dd></div>
        <div><dt>Victòries</dt><dd>{random.winRate} %</dd></div>
      </dl>
      {random.played > 0 && <Distribution dist={random.dist} />}
      <h3>Últimes partides</h3>
      {store.log.length ? (
        <ol className="cd-historial">
          {store.log.slice(0, 12).map((r, i) => (
            <li key={i}>
              <span>{r.spec.kind === 'diari' ? shareDate(r.spec.day) : 'A l’atzar'}</span>
              <span className="cd-historial-pistes" aria-hidden="true">
                {r.guesses.map((g, j) => (
                  <span key={j}>
                    {tileHints(r.secret, g).map((h, k) => (
                      <HintSample key={k} hint={h} />
                    ))}
                  </span>
                ))}
              </span>
              <strong>{r.solved ? `${r.tries}/${MAX_TRIES}` : `X/${MAX_TRIES}`}</strong>
              <span>{formatDuration(r.seconds)}</span>
            </li>
          ))}
        </ol>
      ) : (
        <p className="cd-buit">Encara no has acabat cap partida.</p>
      )}
      <button type="button" className="secondary cd-exporta" onClick={() => exportHistory(store, today)}>
        Exporta l’historial (JSON)
      </button>
    </Modal>
  );
}
