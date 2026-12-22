import { useState, type ReactNode, type Ref } from 'react';
import { whatsappUrl } from '../lliga/champion';
import { ShareIcon } from './icons';
import { NextChallengeBanner } from '../screens/RemidokuBanner';
import './ResultWindow.css';

/**
 * La finestra de resultats comuna de totes les seccions del Remigi (tret del
 * RemiCrack, que té la seva): la partida del dia, el joc lliure, el repte, la
 * lliga, els jeroglífics, el Tretigis i el RemiDoku.
 *
 * Sempre amb la mateixa estructura, de dalt a baix:
 *  1. el capçal: la icona i el nom de la secció (amb el color de la secció),
 *     el títol i la data;
 *  2. la xifra que compta dins d'una fitxa del Remigi, amb el titular al costat;
 *  3. les dades en rajoles;
 *  4. el que és propi de la secció (la taula de punts, el nivell…);
 *  5. els botons per continuar i, a baix de tot, «Comparteix».
 *
 * És negra (com els bàners de l'inici) en el tema clar i en el fosc: a dins,
 * les variables de color són les del tema fosc, perquè qualsevol component
 * que hi vagi a dins es vegi bé.
 */
export type ResultSection = 'dia' | 'remidoku' | 'remiquatre' | 'remicodi' | 'remicolles' | 'remiponts' | 'remisospita' | 'remicrackdia' | 'remiglific' | 'tretigis' | 'lliure' | 'repte' | 'lliga' | 'tv';
export type ResultTone = 'guanya' | 'perd' | 'neutre';

export interface ResultStat {
  label: string;
  value: ReactNode;
}

/**
 * La part de la finestra que diu com ha anat una partida concreta: un mode
 * que ja la sap explicar (la partida del dia) la dona feta al final de partida.
 */
export interface ResultHero {
  title?: ReactNode;
  subtitle?: ReactNode;
  figure: ReactNode;
  unit?: string;
  figureColor?: 'blava' | 'vermella' | 'negra' | 'taronja';
  headline: ReactNode;
  detail?: ReactNode;
  extra?: ReactNode;
  tone?: ResultTone;
}

interface Props {
  section: ResultSection;
  /** Guanya (llum del color de la secció), perd (llum vermella) o neutre. */
  tone?: ResultTone;
  icon: ReactNode;
  /** El nom de la secció, en versaletes: «Partida del dia», «RemiDoku», «Tretigis»… */
  kicker: string;
  title?: ReactNode;
  subtitle?: ReactNode;
  /** La xifra que compta, gran, dins de la fitxa. */
  figure: ReactNode;
  /** El que compta la xifra: «punts», «jugades»… */
  unit?: string;
  /** El color del número de la fitxa, com les fitxes del joc. */
  figureColor?: 'blava' | 'vermella' | 'negra' | 'taronja';
  figureClassName?: string;
  headline: ReactNode;
  detail?: ReactNode;
  /** Una línia més sota el titular (els punts dels rivals, el rècord…). */
  extra?: ReactNode;
  stats?: ResultStat[];
  statsClassName?: string;
  /** El que és propi de la secció, entre les dades i els botons. */
  children?: ReactNode;
  actions?: ReactNode;
  share?: ReactNode;
  className?: string;
  /** «centre»: la xifra a dalt i al mig, amb el titular a sota (el Tretigis). */
  layout?: 'costat' | 'centre';
  /** Si es dona, la finestra és un diàleg amb aquest nom. */
  dialog?: string;
  windowRef?: Ref<HTMLDivElement>;
}

export function ResultWindow({
  section,
  tone = 'guanya',
  icon,
  kicker,
  title,
  subtitle,
  figure,
  unit,
  figureColor = 'blava',
  figureClassName,
  headline,
  detail,
  extra,
  stats,
  statsClassName,
  children,
  actions,
  share,
  className,
  layout = 'costat',
  dialog,
  windowRef,
}: Props) {
  return (
    <div
      ref={windowRef}
      className={['fr', `fr-${section}`, `fr-${tone}`, layout === 'centre' && 'fr-centre', className].filter(Boolean).join(' ')}
      role={dialog ? 'dialog' : undefined}
      aria-label={dialog}
    >
      <div className="fr-cap">
        <span className="fr-icona" aria-hidden="true">
          {icon}
        </span>
        <span className="fr-cap-text">
          <span className="fr-kicker">{kicker}</span>
          {title && <strong className="fr-titol">{title}</strong>}
          {subtitle && <span className="fr-data">{subtitle}</span>}
        </span>
      </div>

      <div className="fr-heroi">
        <span className={['fr-fitxa', figureColor, figureClassName].filter(Boolean).join(' ')}>
          <strong>{figure}</strong>
          {unit && <small>{unit}</small>}
        </span>
        <span className="fr-text">
          <strong className="fr-titular">{headline}</strong>
          {detail && <span className="fr-detall">{detail}</span>}
          {extra}
        </span>
      </div>

      {stats && stats.length > 0 && (
        <dl className={['fr-dades', statsClassName].filter(Boolean).join(' ')}>
          {stats.map((stat) => (
            <div key={stat.label}>
              <dt>{stat.label}</dt>
              <dd>{stat.value}</dd>
            </div>
          ))}
        </dl>
      )}

      <NextChallengeBanner section={section} />
      {children && <div className="fr-cos">{children}</div>}
      {actions && <div className="fr-accions">{actions}</div>}
      {share}
    </div>
  );
}

/**
 * «Comparteix», el mateix botó blanc a totes les finestres: el menú de
 * compartir del mòbil i, si no n'hi ha, WhatsApp (per reptar) o el porta-retalls.
 */
export function ResultShare({
  text,
  title,
  fallback = 'clipboard',
  children,
}: {
  text: string;
  title: string;
  fallback?: 'whatsapp' | 'clipboard';
  /** El text del botó; per defecte, «Comparteix». */
  children?: ReactNode;
}) {
  const [note, setNote] = useState<string | null>(null);
  const share = async () => {
    setNote(null);
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({ text, title });
        return;
      } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError') return;
      }
    }
    try {
      if (fallback === 'whatsapp') {
        window.open(whatsappUrl(text), '_blank', 'noopener,noreferrer');
        return;
      }
      await navigator.clipboard.writeText(text);
      setNote('Copiat! Enganxa-ho on vulguis.');
    } catch {
      setNote(fallback === 'whatsapp' ? 'No s’ha pogut obrir WhatsApp.' : 'No s’ha pogut compartir.');
    }
  };
  return (
    <div className="fr-compartir">
      <button type="button" className="fr-compartir-boto" onClick={() => void share()}>
        <ShareIcon />
        <span>{children ?? 'Comparteix'}</span>
      </button>
      {note && <p role="status">{note}</p>}
    </div>
  );
}
