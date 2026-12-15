import { useEffect, useState } from 'react';
import { MAX_TRIES, feedback, feedbackPegs, formatDuration } from '../remicodi/codi';
import { dailyStats, exportHistory, randomStats, shareDate, type RemicodiStore } from '../remicodi/desat';
import { CodeTile, Distribution, Modal, Peg, Pegs, tileLabel } from './RemicodiPeces';

/*
 * L'exemple de «Com es juga», amb un faristol fictici: 1 vermell, 2 blau,
 * 1 groc i 2 negre. L'intent 1 vermell, 1 groc, 2 vermell, 2 negre dona dues
 * verdes (el 1 vermell i el 2 negre), una taronja (el 1 groc, que hi és però
 * en un altre lloc) i una grisa (el 2 vermell, que no hi és). Les pistes es
 * calculen amb el mateix motor del joc (i una prova ho comprova).
 */
export const EXAMPLE_SECRET = [0, 5, 2, 7] as const;
export const EXAMPLE_GUESS = [0, 2, 4, 7] as const;

const STEPS: readonly { pos: number | null; kind?: 'green' | 'orange' | 'grey'; text: string }[] = [
  { pos: null, text: 'Proves quatre fitxes i l’oponent et respon amb quatre pistes.' },
  { pos: 0, kind: 'green', text: 'Verda: fitxa i lloc correctes.' },
  { pos: 1, kind: 'orange', text: 'Taronja: la fitxa hi és, però en un altre lloc.' },
  { pos: 2, kind: 'grey', text: 'Grisa: aquesta fitxa no hi és.' },
  { pos: null, text: 'Les pistes van agrupades: no diuen quina fitxa és quina. Dedueix-ho!' },
];

/** «Com es juga»: l'exemple animat (pas a pas, o tot de cop amb moviment reduït) i les regles en poques línies. */
export function HowToPlay({ onClose }: { onClose(): void }) {
  const [step, setStep] = useState(0);
  const [auto, setAuto] = useState(() => !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  useEffect(() => {
    if (!auto) return;
    const timer = window.setInterval(() => setStep((s) => (s + 1) % STEPS.length), 2600);
    return () => window.clearInterval(timer);
  }, [auto]);
  const f = feedback(EXAMPLE_SECRET, EXAMPLE_GUESS);
  const current = STEPS[step];
  const focus = current.pos;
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
            <span key={i} className={['cd-exemple-casella', focus !== null && STEPS[step].kind !== 'grey' && EXAMPLE_SECRET[i] === EXAMPLE_GUESS[focus] ? 'focus' : ''].join(' ')}>
              <CodeTile id={id} />
            </span>
          ))}
        </div>
        <div className="cd-exemple-fila">
          <span className="cd-exemple-nom">Intent</span>
          {EXAMPLE_GUESS.map((id, i) => (
            <span key={i} className={['cd-exemple-casella', focus === i ? `focus ${STEPS[step].kind}` : ''].join(' ')} aria-label={tileLabel(id)}>
              <CodeTile id={id} />
            </span>
          ))}
          <Pegs f={f} className={step === STEPS.length - 1 ? 'destaca' : undefined} />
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
        <li><Peg kind="green" /> Fitxa i lloc correctes</li>
        <li><Peg kind="orange" /> Hi és, en un altre lloc</li>
        <li><Peg kind="grey" /> No hi és</li>
      </ul>
      <ul className="cd-regles">
        <li>Toca una fitxa per posar-la a la primera casella lliure, o tria abans la casella. Arrossega-les per moure-les o intercanviar-les; toca-les a la fila per treure-les.</li>
        <li>Mantén premuda una fitxa del faristol (o activa «Anota») per marcar-la com a descartada o probable. Les marques només t’ajuden a recordar.</li>
        <li>Valida quan la fila sigui completa. Una combinació ja provada no gasta cap intent.</li>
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
      <h3>Últimes partides</h3>
      {store.log.length ? (
        <ol className="cd-historial">
          {store.log.slice(0, 12).map((r, i) => (
            <li key={i}>
              <span>{r.spec.kind === 'diari' ? shareDate(r.spec.day) : 'A l’atzar'}</span>
              <span className="cd-historial-pistes" aria-hidden="true">
                {r.guesses.map((g, j) => (
                  <span key={j}>
                    {feedbackPegs(feedback(r.secret, g)).map((p, k) => (
                      <Peg key={k} kind={p} />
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
