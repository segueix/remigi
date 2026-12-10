import { memo, useEffect } from 'react';
import {
  POINTS,
  isActive,
  starThresholds,
  type Mask,
} from '../remicrack/remicrack';
import { OBJECTIVE_INFO, OPENING_VALUE, objectiveText, type Objective } from '../remicrack/objectius';
import {
  CHAPTER_LENGTH,
  maskSize,
} from '../remicrack/nivells';

import { type CloudHandle } from '../cloud/useCloud';
import { preloadFirebase } from '../cloud/firebase';

import { fmt } from '../remicrack/partida';

/** Peces de la pantalla del RemiCrack: la silueta, el capítol, la safata, les estrelles del final, les regles i el compte. */
/** La silueta d'una forma, en petit (a l'entrada del nivell i al botó per continuar). */
export function Silueta({ mask, className }: { mask: Mask; className?: string }) {
  const size = maskSize(mask);
  return (
    <span className={className ? `rc-silueta ${className}` : 'rc-silueta'} style={{ '--rc-n': size } as React.CSSProperties} aria-hidden="true">
      {mask
        .slice(0, size)
        .flatMap((row, r) => row.slice(0, size).map((on, c) => <i key={`${r},${c}`} className={on ? 'on' : undefined} />))}
    </span>
  );
}

/** Les deu posicions del capítol: les superades, la d'ara i les que vénen. */
export function Capitol({ level }: { level: number }) {
  const slot = (level - 1) % CHAPTER_LENGTH;
  const chapter = Math.ceil(level / CHAPTER_LENGTH);
  return (
    <span className="rc-capitol" role="img" aria-label={`Capítol ${chapter}: nivell ${slot + 1} de ${CHAPTER_LENGTH}`}>
      {Array.from({ length: CHAPTER_LENGTH }, (_, i) => (
        <i key={i} className={i < slot ? 'fet' : i === slot ? 'ara' : undefined} />
      ))}
    </span>
  );
}

/**
 * La safata: el fons del tauler, que ressegueix les caselles actives. Cada
 * casella activa sap quins costats toquen un buit (o la vora) i hi dibuixa el
 * contorn, amb la cantonada arrodonida quan dos costats ho són.
 */
export const Safata = memo(function Safata({ mask, size }: { mask: Mask; size: number }) {
  return (
    <div className="rc-safata" aria-hidden="true">
      {mask.slice(0, size).flatMap((row, r) =>
        row.slice(0, size).map((on, c) => {
          if (!on) return <i key={`${r},${c}`} />;
          const edge = (dr: number, dc: number) => !isActive(mask, { row: r + dr, col: c + dc });
          const cls = ['rc-slot', (r + c) % 2 ? 'senar' : 'parell', edge(-1, 0) && 'v-n', edge(1, 0) && 'v-s', edge(0, -1) && 'v-o', edge(0, 1) && 'v-e']
            .filter(Boolean)
            .join(' ');
          return <i key={`${r},${c}`} className={cls} />;
        }),
      )}
    </div>
  );
});

/**
 * Les estrelles del final, com les dels jeroglífics («Ho veus?»): surten d'una
 * en una amb un bot, les guanyades daurades i les altres apagades. Aquí no
 * s'esvaeixen: a sota hi ha els botons.
 */
export function EstrellesFinal({ stars }: { stars: number }) {
  return (
    <div className="quiz-encert-fila rc-final-estrelles" role="img" aria-label={`${stars} ${stars === 1 ? 'estrella' : 'estrelles'}`}>
      {[0, 1, 2].map((at) => (
        <span
          key={at}
          className={at < stars ? 'quiz-encert-estrella plena' : 'quiz-encert-estrella'}
          style={{ animationDelay: `${0.15 + at * 0.22}s` }}
        >
          ★
        </span>
      ))}
    </div>
  );
}

/** L'explicació llarga de les regles (a l'ajuda). */
export function Regles({ target, moves, numbers, objective }: { target: number; moves: number; numbers: number; objective?: Objective }) {
  return (
    <>
      <p>
        Intercanvia dues peces veïnes (toca-les una rere l’altra o llisca el dit). Un <strong>trio</strong> (mateix
        número, colors diferents) o una <strong>escala</strong> (tres seguits del mateix color) esborra tota la fila o
        la columna, també a l’altra banda dels buits.
      </p>
      <p>
        Els <strong>daus</strong> d’aquella línia esclaten i esborren la seva perpendicular. Es mouen sempre (rodant: la
        cara puja un número) i fan de qualsevol color; dos daus junts s’emporten tantes fitxes com sumen.
      </p>
      <p>
        Una <strong>jugada doble</strong>, que esborra dues línies o més alhora, multiplica els punts: ×2 amb dues
        línies, ×3,5 amb tres. El tauler no et diu on hi ha jugades: les has de trobar tu. Si t’encalles, el botó de la
        <strong> pista</strong> te n’ensenya una (en gasta una).
      </p>
      <p>
        Els buits tallen el tauler: no s’hi pot moure res a través. Les peces cauen dins de cada tram i n’entren de noves
        per dalt de cada tram. Les combinacions que es formen soles fan una <strong>reacció en cadena</strong>, que
        multiplica els punts de cada pas (×1,5, ×2… fins a ×3).
      </p>
      <p>
        Molts nivells porten un <strong>objectiu del Remigi</strong>: fer trios o escales, baixar fitxes d’un color, fer
        una sortida de 30 (una jugada que d’entrada sumi 30 o més, com per obrir al Remigi), recuperar comodins, netejar
        les rajoles brutes o baixar els gerros. Complir-lo és la ★ i passa el nivell; ★★ i ★★★ van pels punts.
      </p>
      <p>
        A sota del tauler hi ha el teu <strong>faristol</strong>, amb tres fitxes. A cada jugada pots
        triar: intercanviar dues fitxes veïnes del tauler, o tocar una fitxa del faristol i després la fitxa del tauler on
        la vols baixar. La fitxa baixada ha de fer trio o escala, i la del tauler va al faristol. Com per obrir al Remigi,
        la primera vegada la jugada ha de sumar {OPENING_VALUE} o més d’entrada (les fitxes de les línies que s’esborren i
        els daus). Fins aleshores, en triar una fitxa del faristol, el tauler marca on es pot posar i quant sumaria: les
        daurades arriben a {OPENING_VALUE} i la més brillant és la que més suma. Després, n’hi ha prou que faci combinació,
        i ja no es marca res. Cada baixada
        gasta un moviment, i pots baixar-ne tantes com vulguis. Si baixes sobre un comodí, el comodí va al teu faristol.
      </p>
      {objective ? (
        <p>
          En aquest nivell, les fitxes van de l’1 al {numbers}. Objectiu: <strong>{objectiveText(objective)}</strong>.{' '}
          {OBJECTIVE_INFO[objective.kind].how} Estrelles: ★ en complir-lo, ★★ a {fmt(starThresholds(target)[1])} punts i ★★★ a{' '}
          {fmt(starThresholds(target)[2])}. El nivell s’acaba quan gastes els {moves} moviments, encara que ja l’hagis
          complert; només s’acaba abans si arribes a ★★★, i llavors cada moviment que et quedi suma {POINTS.spareMove}.
        </p>
      ) : (
        <p>
          En aquest nivell, les fitxes van de l’1 al {numbers}. Estrelles: ★ en arribar a {fmt(starThresholds(target)[0])}, ★★ a{' '}
          {fmt(starThresholds(target)[1])} i ★★★ a {fmt(starThresholds(target)[2])}. El nivell s’acaba quan gastes els {moves} moviments,
          encara que ja hagis arribat a l’objectiu; només s’acaba abans si arribes a ★★★, i llavors cada moviment que et
          quedi suma {POINTS.spareMove}.
        </p>
      )}
    </>
  );
}

/** A «Com es juga»: el progrés al compte de Google (o el botó per entrar-hi). */
export function CompteNuvol({ cloud }: { cloud: CloudHandle }) {
  // Safari a l'iPhone només obre la finestra de Google si Firebase ja és carregat en tocar.
  useEffect(() => preloadFirebase(), []);
  if (cloud.checking) return null;
  if (cloud.user)
    return (
      <p className="rc-nuvol small" role="status">
        Progrés desat al teu compte de Google: el nivell, les ajudes, les estrelles i els cofres es recuperen en qualsevol aparell.
      </p>
    );
  return (
    <div className="rc-nuvol">
      <p className="small">Entra amb Google i el nivell i les ajudes es desaran al teu compte, per no perdre’ls si canvies de mòbil.</p>
      <button type="button" className="rc-zero-boto" onClick={cloud.signIn}>
        Entra amb Google
      </button>
      {cloud.error && (
        <p className="small" role="alert">
          {cloud.error}
        </p>
      )}
    </div>
  );
}

/** Els cinc puntes de l'estrella gran (radis 48 i 20). */
export const STAR_POINTS = Array.from({ length: 10 }, (_, i) => {
  const r = i % 2 ? 20 : 48;
  const a = (Math.PI / 5) * i - Math.PI / 2;
  return `${(r * Math.cos(a)).toFixed(1)},${(r * Math.sin(a)).toFixed(1)}`;
}).join(' ');
