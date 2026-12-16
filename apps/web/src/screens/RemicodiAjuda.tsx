import { useEffect, useState } from 'react';
import { MAX_TRIES, TILE_COUNT, feedback, formatDuration, groupedHints, tileHints, type Hint } from '../remicodi/codi';
import { dailyStats, exportHistory, randomStats, shareDate, type RemicodiStore } from '../remicodi/desat';
import { Clues, CodeTile, Distribution, HintSample, Modal, tileLabel } from './RemicodiPeces';

/*
 * L'exemple de «Com es juga», amb un faristol fictici: 1 vermell, 2 blau,
 * 1 lila i 2 negre. L'intent 1 vermell, 1 lila, 2 groc, 2 negre té 2 fitxes
 * al seu lloc (el 1 vermell i el 2 negre), 1 en un altre lloc (el 1 lila) i
 * 1 que no hi és (el 2 groc). El joc només diu els números: «2» en verd i
 * «1» en blau. Les pistes es calculen amb el mateix motor del joc (i una
 * prova ho comprova).
 */
export const EXAMPLE_SECRET = [0, 6, 4, 8] as const;
export const EXAMPLE_GUESS = [0, 4, 7, 8] as const;

const STEPS: readonly { focus: Hint | 'copia' | null; text: string }[] = [
  { focus: null, text: 'Proves quatre fitxes i, en validar, reps les pistes agrupades, en números.' },
  { focus: 'green', text: 'Verd: quantes fitxes són al seu lloc. Aquí, 2. No et diu quines!' },
  { focus: 'blue', text: 'Blau: quantes té l’oponent en un altre lloc. Aquí, 1.' },
  { focus: 'red', text: 'La que queda no hi és. Les teves anotacions t’ajuden a recordar-ho.' },
  { focus: 'copia', text: 'Toca un intent anterior per copiar-lo a la fila i canvia només les fitxes que vulguis.' },
];

/** «Com es juga»: l'exemple animat (pas a pas, o tot de cop amb moviment reduït) i les regles en poques línies. */
export function HowToPlay({ onClose }: { onClose(): void }) {
  const [step, setStep] = useState(0);
  const [auto, setAuto] = useState(() => !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  useEffect(() => {
    if (!auto) return;
    const timer = window.setInterval(() => setStep((s) => (s + 1) % STEPS.length), 2800);
    return () => window.clearInterval(timer);
  }, [auto]);
  // Només per a l'exemple: aquí es veu quina fitxa correspon a cada pista. Al joc, no.
  const hints = tileHints(EXAMPLE_SECRET, EXAMPLE_GUESS);
  const current = STEPS[step];
  const focus = current.focus;
  return (
    <Modal label="Com es juga" onClose={onClose} className="cd-ajuda">
      <h3>Com es juga</h3>
      <p className="cd-ajuda-intro">
        L’oponent amaga <strong>4 fitxes</strong> de les {TILE_COUNT} del teu faristol (cinc colors, amb el lila, i l’1 i el 2), sense
        repetir-ne cap. Endevina quines són i en quin ordre en <strong>{MAX_TRIES} intents</strong>.
      </p>
      <div className="cd-exemple" data-pas={step}>
        <div className="cd-exemple-fila">
          <span className="cd-exemple-nom">Amagat</span>
          {EXAMPLE_SECRET.map((id, i) => (
            <span key={i} className={['cd-exemple-casella', (focus === 'green' || focus === 'blue') && EXAMPLE_GUESS.some((g, j) => g === id && hints[j] === focus) && 'focus'].filter(Boolean).join(' ')}>
              <CodeTile id={id} />
            </span>
          ))}
        </div>
        <div className={['cd-exemple-fila', focus === 'copia' && 'copia'].filter(Boolean).join(' ')}>
          <span className="cd-exemple-nom">Intent</span>
          {EXAMPLE_GUESS.map((id, i) => (
            <span key={i} className={['cd-exemple-casella', focus !== null && focus !== 'copia' && hints[i] === focus && 'focus'].filter(Boolean).join(' ')} aria-label={tileLabel(id)}>
              <CodeTile id={id} />
            </span>
          ))}
          {step > 0 && <Clues feedback={feedback(EXAMPLE_SECRET, EXAMPLE_GUESS)} />}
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
        <li><HintSample hint="green" /> Quantes són al seu lloc</li>
        <li><HintSample hint="blue" /> Quantes són en un altre lloc</li>
      </ul>
      <ul className="cd-regles">
        <li>Toca una fitxa per posar-la a la primera casella lliure, o tria abans la casella. Arrossega-les per moure-les o intercanviar-les; toca-les a la fila per treure-les.</li>
        <li>Toca un intent anterior per copiar-lo a la fila i modificar-lo.</li>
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
                    {groupedHints(feedback(r.secret, g)).map((h, k) => (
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
