import { useEffect, useState } from 'react';
import { MAX_TRIES, formatDuration, tileHints, type Hint } from '../remicodi/codi';
import { dailyStats, exportHistory, randomStats, shareDate, sizeStats, type RemicodiStore } from '../remicodi/desat';
import { CodeTile, Distribution, HINT_CLASS, HINT_LABEL, HintSample, Modal, tileLabel } from './RemicodiPeces';

/*
 * L'exemple de «Com es juga», amb un faristol fictici: 1 vermell, 2 blau,
 * 1 groc i 2 negre. L'intent 1 vermell, 1 groc, 2 vermell, 2 negre dona marc
 * verd al 1 vermell i al 2 negre (al seu lloc), blau al 1 groc (hi és, però en
 * un altre lloc) i vermell al 2 vermell (no hi és). Els marcs es calculen amb
 * el mateix motor del joc (i una prova ho comprova).
 */
export const EXAMPLE_SECRET = [0, 5, 2, 7] as const;
export const EXAMPLE_GUESS = [0, 2, 4, 7] as const;

const STEPS: readonly { pos: number | null; text: string }[] = [
  { pos: null, text: 'Proves quatre fitxes i, en validar, cada una rep un marc.' },
  { pos: 0, text: 'Marc verd: la fitxa és al seu lloc.' },
  { pos: 1, text: 'Marc blau: l’oponent la té, però en un altre lloc.' },
  { pos: 2, text: 'Marc vermell: l’oponent no la té.' },
  { pos: null, text: 'Amb els marcs, endevina el faristol en els intents que et queden.' },
];

/** Quants marcs de l'intent es veuen a cada pas de l'exemple (l'últim, tots). */
const shownAt = (step: number) => (step === STEPS.length - 1 ? 4 : step);

/** «Com es juga»: l'exemple animat (pas a pas, o tot de cop amb moviment reduït) i les regles en poques línies. */
export function HowToPlay({ onClose }: { onClose(): void }) {
  const [step, setStep] = useState(0);
  const [auto, setAuto] = useState(() => !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  useEffect(() => {
    if (!auto) return;
    const timer = window.setInterval(() => setStep((s) => (s + 1) % STEPS.length), 2600);
    return () => window.clearInterval(timer);
  }, [auto]);
  const hints = tileHints(EXAMPLE_SECRET, EXAMPLE_GUESS);
  const current = STEPS[step];
  const focus = current.pos;
  const focusHint: Hint | null = focus === null ? null : hints[focus];
  return (
    <Modal label="Com es juga" onClose={onClose} className="cd-ajuda">
      <h3>Com es juga</h3>
      <p className="cd-ajuda-intro">
        L’oponent amaga <strong>4 fitxes</strong> del teu faristol, sense repetir-ne cap. Endevina quines són i en quin ordre
        en <strong>{MAX_TRIES} intents</strong>.
      </p>
      <div className="cd-exemple" data-pas={step}>
        <div className="cd-exemple-fila">
          <span className="cd-exemple-nom">Amagat</span>
          {EXAMPLE_SECRET.map((id, i) => (
            <span key={i} className={['cd-exemple-casella', focus !== null && focusHint !== 'red' && EXAMPLE_SECRET[i] === EXAMPLE_GUESS[focus] ? 'focus' : ''].join(' ')}>
              <CodeTile id={id} />
            </span>
          ))}
        </div>
        <div className="cd-exemple-fila">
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
        <li>Mantén premuda una fitxa del faristol (o activa «Anota») per marcar-la com a descartada o probable. Les marques només t’ajuden a recordar.</li>
        <li>Valida quan la fila sigui completa. Una combinació ja provada no gasta cap intent.</li>
        <li>Abans de començar una partida pots triar 8, 10 o 12 fitxes: com més fitxes, més difícil.</li>
        <li>El repte del dia és igual per a tothom. A la classificació passa davant qui fa menys intents i, amb els mateixos, menys temps. Després, el dau et dona partides a l’atzar.</li>
      </ul>
      <button type="button" className="cd-ajuda-som-hi" onClick={onClose}>
        Som-hi!
      </button>
    </Modal>
  );
}

/** Les estadístiques (repte del dia i partides a l'atzar, separades) i l'historial exportable. */
export function StatsDialog({ store, today, onClose }: { store: RemicodiStore; today: string; onClose(): void }) {
  const daily = dailyStats(store.daily, today);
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
      <h3>Per mida</h3>
      <table className="cd-mides">
        <thead>
          <tr>
            <th scope="col">Fitxes</th>
            <th scope="col">Jugades</th>
            <th scope="col">Victòries</th>
            <th scope="col">Intents</th>
            <th scope="col">Temps</th>
          </tr>
        </thead>
        <tbody>
          {sizeStats(store.log).map((m) => (
            <tr key={m.tiles} className={m.tiles === store.tiles ? 'triada' : undefined}>
              <th scope="row">{m.tiles}</th>
              <td>{m.played}</td>
              <td>{m.played ? `${Math.round((100 * m.won) / m.played)} %` : '–'}</td>
              <td>{m.meanTries === null ? '–' : m.meanTries.toFixed(1).replace('.', ',')}</td>
              <td>{m.meanSeconds === null ? '–' : formatDuration(m.meanSeconds)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="cd-mides-nota">Intents i temps: la mitjana de les victòries.</p>
      <h3>Últimes partides</h3>
      {store.log.length ? (
        <ol className="cd-historial">
          {store.log.slice(0, 12).map((r, i) => (
            <li key={i}>
              <span>
                {r.spec.kind === 'diari' ? shareDate(r.spec.day) : 'A l’atzar'}
                <small> · {r.spec.tiles}</small>
              </span>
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
