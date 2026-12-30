/**
 * Icones de traç per als botons del torn, estil aplicació. Dibuixades aquí
 * mateix (SVG en línia) per no dependre de cap llibreria: hereten el color del
 * botó amb `currentColor` i són decoratives (el nom accessible el posa el
 * botó), per això van amb `aria-hidden`.
 */
function Icon({ children }: { children: React.ReactNode }) {
  return (
    <svg
      className="icona"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

/** Acabar jugada: la confirmació de tota la vida. */
export const CheckIcon = () => (
  <Icon>
    <polyline points="4.5 12.5 9.5 17.5 19.5 6.5" />
  </Icon>
);

/** Robar fitxa: una fitxa nova que s'afegeix. */
export const DrawIcon = () => (
  <Icon>
    <rect x="7" y="3.5" width="10" height="17" rx="2" />
    <line x1="12" y1="9.5" x2="12" y2="14.5" />
    <line x1="9.5" y1="12" x2="14.5" y2="12" />
  </Icon>
);

/** Passar torn: endavant, que jugui el següent. */
export const PassIcon = () => (
  <Icon>
    <polyline points="6 5.5 14.5 12 6 18.5" />
    <line x1="18.5" y1="5.5" x2="18.5" y2="18.5" />
  </Icon>
);

/** Desfer canvis: enrere. */
export const UndoIcon = () => (
  <Icon>
    <polyline points="9 14 4 9 9 4" />
    <path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />
  </Icon>
);


/** Corregir: un llapis, per tornar a tocar la jugada. */
export const PencilIcon = () => (
  <Icon>
    <path d="M4 20l1-4.5L16.5 4a2.1 2.1 0 0 1 3 0l.5.5a2.1 2.1 0 0 1 0 3L8.5 19Z" />
    <line x1="14.5" y1="6" x2="18" y2="9.5" />
  </Icon>
);

/** Refer: el desfer, mirat al mirall. */
export const RedoIcon = () => (
  <Icon>
    <polyline points="15 14 20 9 15 4" />
    <path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13" />
  </Icon>
);

/** Mostrar la solució: un ull que la mira. */
export const EyeIcon = () => (
  <Icon>
    <path d="M2.5 12s3.5-6.5 9.5-6.5S21.5 12 21.5 12s-3.5 6.5-9.5 6.5S2.5 12 2.5 12Z" />
    <circle cx="12" cy="12" r="2.6" />
  </Icon>
);

/** Següent: endavant, cap a la pròxima oportunitat. */
export const NextIcon = () => (
  <Icon>
    <line x1="4" y1="12" x2="19" y2="12" />
    <polyline points="13 5.5 19.5 12 13 18.5" />
  </Icon>
);

/** Girar la pantalla: un mòbil dret i la fletxa que el tomba. */
export const RotateIcon = () => (
  <Icon>
    <rect x="4" y="3" width="9.5" height="15" rx="2" />
    <path d="M17 6a5.5 5.5 0 0 1 4 5.5V15" />
    <polyline points="18.5 13 21 16 23.5 13" />
  </Icon>
);

/*
 * Icones grans de les tres maneres de jugar (pantalla d'inici). Mateix estil
 * de traç que les dels botons del torn.
 */

/** Joc lliure: dues fitxes, amb les formes dels colors (cercle i triangle). */
export const FreePlayIcon = () => (
  <Icon>
    <rect x="3" y="4.5" width="8" height="14" rx="1.6" />
    <rect x="13" y="4.5" width="8" height="14" rx="1.6" />
    <circle cx="7" cy="11.5" r="2" />
    <path d="M17 9.5l2.2 4h-4.4z" />
  </Icon>
);

/** Repte: la bandera d'arribada, que hi ha un final i un marcador. */
export const ChallengeIcon = () => (
  <Icon>
    <line x1="5" y1="21" x2="5" y2="3.5" />
    <path d="M5 4h12l-2.5 4 2.5 4H5" />
  </Icon>
);

/** Lliga: el trofeu. */
export const LeagueIcon = () => (
  <Icon>
    <path d="M8 4h8v5a4 4 0 0 1-8 0z" />
    <path d="M8 6H5a2.5 2.5 0 0 0 3 4" />
    <path d="M16 6h3a2.5 2.5 0 0 1-3 4" />
    <line x1="12" y1="13" x2="12" y2="17" />
    <path d="M8.5 20.5h7l-1-3.5h-5z" />
  </Icon>
);

/** Partida del dia: el full del calendari. */
export const DailyIcon = () => (
  <Icon>
    <rect x="4" y="5" width="16" height="15.5" rx="2" />
    <line x1="4" y1="10" x2="20" y2="10" />
    <line x1="8.5" y1="3" x2="8.5" y2="7" />
    <line x1="15.5" y1="3" x2="15.5" y2="7" />
    <polyline points="9 15 11 17 15.5 13" />
  </Icon>
);

/** Compartir: la fletxa que surt de la capsa, com al menú de compartir del mòbil. */
export const ShareIcon = () => (
  <Icon>
    <path d="M12 3.5v11" />
    <polyline points="7.5 8 12 3.5 16.5 8" />
    <path d="M8 11H6.5A1.5 1.5 0 0 0 5 12.5v6A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5v-6a1.5 1.5 0 0 0-1.5-1.5H16" />
  </Icon>
);

/** Localitat: el punt del mapa. */
export const PinIcon = () => (
  <Icon>
    <path d="M12 21s-6.5-6.2-6.5-11a6.5 6.5 0 0 1 13 0c0 4.8-6.5 11-6.5 11z" />
    <circle cx="12" cy="10" r="2.3" />
  </Icon>
);

/*
 * Icones del reproductor de la Remigi TV. Mateix traç que les del torn; les
 * de reproduir i pausa, plenes, perquè es reconeguin d'un cop d'ull.
 */

/** Reproduir: el triangle de sempre. */
export const PlayIcon = () => (
  <Icon>
    <path d="M7.5 5.2v13.6a.8.8 0 0 0 1.2.7l10.6-6.8a.8.8 0 0 0 0-1.4L8.7 4.5a.8.8 0 0 0-1.2.7z" fill="currentColor" />
  </Icon>
);

/** Pausa: dues barres. */
export const PauseIcon = () => (
  <Icon>
    <rect x="6.5" y="5" width="3.6" height="14" rx="1" fill="currentColor" />
    <rect x="13.9" y="5" width="3.6" height="14" rx="1" fill="currentColor" />
  </Icon>
);

/** Al començament: la barra i el triangle cap enrere. */
export const FirstIcon = () => (
  <Icon>
    <line x1="5.5" y1="5.5" x2="5.5" y2="18.5" />
    <polyline points="17.5 5.5 9.5 12 17.5 18.5" />
  </Icon>
);

/** Moviment anterior: un pas enrere. */
export const StepBackIcon = () => (
  <Icon>
    <polyline points="15 5.5 8.5 12 15 18.5" />
  </Icon>
);

/** Moviment següent: un pas endavant. */
export const StepForwardIcon = () => (
  <Icon>
    <polyline points="9 5.5 15.5 12 9 18.5" />
  </Icon>
);

/** Les veus dels comentaristes: un micròfon. */
export const VoiceIcon = ({ off }: { off?: boolean }) => (
  <Icon>
    <rect x="9" y="3" width="6" height="11" rx="3" />
    <path d="M5.5 11a6.5 6.5 0 0 0 13 0" />
    <line x1="12" y1="17.5" x2="12" y2="21" />
    {off && <line x1="4" y1="3.5" x2="20" y2="20.5" />}
  </Icon>
);

/**
 * La música: una corxera doble amb els caps plens, la mateixa a totes les
 * seccions (inici, RemiCrack, Tretigis, RemiDoku, Remigi TV i entre
 * partides). Apagada, una ratlla la travessa.
 */
export const MusicIcon = ({ off }: { off?: boolean }) => (
  <Icon>
    <path d="M9 17V5.5l10.5-2.5V15" />
    <path d="M9 9l10.5-2.5" />
    <ellipse cx="6.4" cy="17.2" rx="2.6" ry="2.1" fill="currentColor" stroke="none" />
    <ellipse cx="16.9" cy="15.2" rx="2.6" ry="2.1" fill="currentColor" stroke="none" />
    {off && <line x1="3.5" y1="3.5" x2="20.5" y2="20.5" />}
  </Icon>
);

/** La configuració: una roda dentada (la mateixa a l'inici i a totes les seccions). */
export const SettingsIcon = () => (
  <Icon>
    <circle cx="12" cy="12" r="3" />
    <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
  </Icon>
);

/** La sincronització: un núvol amb la marca de fet (o amb la fletxa, si encara no s'ha fet). */
export const CloudIcon = ({ done }: { done?: boolean }) => (
  <Icon>
    <path d="M7 18.5h10.5a4 4 0 0 0 .6-8 6 6 0 0 0-11.6-1.3A4.7 4.7 0 0 0 7 18.5z" />
    {done ? <polyline points="9.2 13.6 11.4 15.6 15 11.6" /> : <><line x1="12" y1="16" x2="12" y2="10.5" /><polyline points="9.8 12.6 12 10.4 14.2 12.6" /></>}
  </Icon>
);

/** Un llibre obert: el tutorial i les regles. */
export const BookIcon = () => (
  <Icon>
    <path d="M12 6.5C10 5 7 4.5 3.5 5v13c3.5-.5 6.5 0 8.5 1.5 2-1.5 5-2 8.5-1.5V5C17 4.5 14 5 12 6.5z" />
    <line x1="12" y1="6.5" x2="12" y2="19.5" />
  </Icon>
);

/** Fletxa petita cap a la dreta (les files que obren una altra pantalla). */
export const ChevronIcon = () => (
  <Icon>
    <polyline points="9 5.5 15.5 12 9 18.5" />
  </Icon>
);

/** Esborrar: la paperera. */
export const TrashIcon = () => (
  <Icon>
    <polyline points="4 7 20 7" />
    <path d="M9 7V4.5h6V7" />
    <path d="M6.5 7l1 12.5a1.5 1.5 0 0 0 1.5 1.5h6a1.5 1.5 0 0 0 1.5-1.5l1-12.5" />
  </Icon>
);

/** Historial: un rellotge amb la fletxa que torna enrere (les partides d'abans). */
export const HistoryIcon = () => (
  <Icon>
    <path d="M3.5 12a8.5 8.5 0 1 0 2.5-6" />
    <polyline points="3.5 3.5 3.5 8 8 8" />
    <polyline points="12 7.5 12 12 15 14" />
  </Icon>
);

/** La Remigi TV: una pantalla amb antenes i, a dins, una fitxa. */
export const TvIcon = () => (
  <Icon>
    <rect x="2.5" y="7" width="19" height="13.5" rx="2.5" />
    <polyline points="8 2.5 12 7 16 2.5" />
    <rect x="9.5" y="10" width="5" height="7.5" rx="1" />
  </Icon>
);

/** Endavant: la fletxa dels botons dels bàners de l'inici. */
export const ArrowIcon = () => (
  <Icon>
    <line x1="5" y1="12" x2="19" y2="12" />
    <polyline points="13 6 19 12 13 18" />
  </Icon>
);

/** La ratxa: una flama plena (fa servir el color del text). */
export const FlameIcon = () => (
  <svg className="icona" viewBox="0 0 24 24" aria-hidden="true">
    <path
      fill="currentColor"
      d="M12.6 2.5c.9 3.6-1.4 5.5-3 7.6-1.2 1.6-2.1 3.1-2.1 5.1a5.5 5.5 0 0 0 11 0c0-2.8-1.6-4.5-2.9-6 .1 2.2-.9 3.4-2 3.6.8-3.4-.1-7.4-1-10.3Z"
    />
  </svg>
);

/** La classificació: tres barres de podi. */
export const RankingIcon = () => (
  <Icon>
    <line x1="6" y1="20" x2="6" y2="13" />
    <line x1="12" y1="20" x2="12" y2="5" />
    <line x1="18" y1="20" x2="18" y2="10" />
  </Icon>
);

/** El RemiDoku: el tauler de caselles amb una fitxa posada i una per posar. */
export const RemidokuIcon = () => (
  <Icon>
    <rect x="3" y="3" width="18" height="18" rx="2.5" />
    <line x1="9" y1="3" x2="9" y2="21" />
    <line x1="15" y1="3" x2="15" y2="21" />
    <line x1="3" y1="9" x2="21" y2="9" />
    <line x1="3" y1="15" x2="21" y2="15" />
    <rect x="10.6" y="10.6" width="2.8" height="2.8" rx="0.6" fill="currentColor" stroke="none" />
  </Icon>
);

/** Les tres pistes fixes del RemiQuatre. */
export const RemiquatreIcon = () => (
  <Icon>
    <rect x="2" y="2" width="20" height="20" rx="4" />
    <path d="M7 2v20M12 2v20M17 2v20M2 7h20M2 12h20M2 17h20" strokeWidth="1.1" />
    <path d="M8 3h3v3H8zM18 8h3v3h-3zM3 13h3v3H3z" fill="currentColor" strokeWidth="1" />
  </Icon>
);

/** El RemiGlífic: dues fitxes que entren a la taula, amb l'interrogant del jeroglífic. */
export const RemiglificIcon = () => (
  <Icon>
    <rect x="3" y="9" width="7" height="10" rx="1.5" />
    <rect x="14" y="9" width="7" height="10" rx="1.5" />
    <path d="M10.2 5.2a1.9 1.9 0 1 1 2.6 1.8c-.5.2-.8.6-.8 1.1v.4" />
    <circle cx="12" cy="10.6" r="0.6" fill="currentColor" stroke="none" />
  </Icon>
);

/** El jeroglífic de la Remigi TV: una lupa sobre una fitxa. */
export const QuizIcon = () => (
  <Icon>
    <rect x="3.5" y="3" width="10" height="13" rx="2" />
    <circle cx="15" cy="15" r="4.2" />
    <line x1="18.1" y1="18.1" x2="21" y2="21" />
  </Icon>
);

/** El Tretigis: una fitxa que cau damunt de tres de posades. */
export const FallingIcon = () => (
  <Icon>
    <rect x="9" y="2.5" width="6" height="6" rx="1.2" />
    <line x1="12" y1="10.5" x2="12" y2="12.5" />
    <rect x="2.5" y="15" width="6" height="6" rx="1.2" />
    <rect x="9" y="15" width="6" height="6" rx="1.2" />
    <rect x="15.5" y="15" width="6" height="6" rx="1.2" />
  </Icon>
);

/** Tornar enrere: la fletxa cap a l'esquerra. */
export const BackIcon = () => (
  <Icon>
    <line x1="19" y1="12" x2="5" y2="12" />
    <polyline points="11 5.5 4.5 12 11 18.5" />
  </Icon>
);

/** L'ajuda: un interrogant dins d'un cercle. */
export const HelpIcon = () => (
  <Icon>
    <circle cx="12" cy="12" r="9" />
    <path d="M9.3 9.4a2.8 2.8 0 0 1 5.4 1c0 1.9-2.7 2.3-2.7 4" />
    <line x1="12" y1="17.6" x2="12" y2="17.7" />
  </Icon>
);

/** Els efectes sonors: un altaveu amb ones (ratllat si estan apagats). */
export const SpeakerIcon = ({ off }: { off?: boolean }) => (
  <Icon>
    <path d="M4 9.5h3.5L12.5 5v14l-5-4.5H4Z" />
    {off ? (
      <>
        <line x1="16" y1="9.5" x2="21" y2="14.5" />
        <line x1="21" y1="9.5" x2="16" y2="14.5" />
      </>
    ) : (
      <>
        <path d="M16 9a4 4 0 0 1 0 6" />
        <path d="M18.5 6.5a7.5 7.5 0 0 1 0 11" />
      </>
    )}
  </Icon>
);

/** Una pista: una bombeta. */
export const HintIcon = () => (
  <Icon>
    <path d="M9 17.5h6" />
    <path d="M10 20.5h4" />
    <path d="M8.6 14.5a6 6 0 1 1 6.8 0c-.6.5-.9 1.2-.9 2v1h-5v-1c0-.8-.3-1.5-.9-2Z" />
  </Icon>
);

/** Les dades de la partida: un gràfic de barres sobre un eix. */
export const StatsIcon = () => (
  <Icon>
    <polyline points="3.5 3.5 3.5 20.5 20.5 20.5" />
    <line x1="8" y1="16.5" x2="8" y2="12" />
    <line x1="12.5" y1="16.5" x2="12.5" y2="7.5" />
    <line x1="17" y1="16.5" x2="17" y2="10" />
  </Icon>
);

/** Tornar a jugar: una fletxa que fa la volta. */
export const ReplayIcon = () => (
  <Icon>
    <path d="M20 12a8 8 0 1 1-2.4-5.7" />
    <polyline points="20.5 3.5 20.5 8.5 15.5 8.5" />
  </Icon>
);

/** Començar de zero: la fletxa que torna enrere fins al principi. */
export const ResetIcon = () => (
  <Icon>
    <path d="M4 12a8 8 0 1 0 2.4-5.7" />
    <polyline points="3.5 3.5 3.5 8.5 8.5 8.5" />
    <line x1="12" y1="8" x2="12" y2="12.5" />
  </Icon>
);

/** El descans: una fulla. */
export const LeafIcon = () => (
  <Icon>
    <path d="M5 19c0-8 5-14 15-14 0 10-6 15-14 15" />
    <path d="M5 19c3-4 6-6.5 9.5-8.5" />
  </Icon>
);

/** RemiCrack, ajuda «martell»: treu una peça. */
export const HammerIcon = () => (
  <Icon>
    <path d="M13.5 6.5 9 2.8 6.2 5.6l3.6 4.5" />
    <path d="M7.5 4.2 4.3 7.4l1.8 1.8 3.2-3.2" />
    <path d="M11.6 8.4l8.6 8.6a1.9 1.9 0 0 1-2.7 2.7L8.9 11.1" />
  </Icon>
);

/** RemiCrack, ajuda «intercanvi lliure»: dues fletxes que es creuen. */
export const SwapIcon = () => (
  <Icon>
    <path d="M4 8h13M14 4.5 17.5 8 14 11.5" />
    <path d="M20 16H7M10 12.5 6.5 16l3.5 3.5" />
  </Icon>
);

/** RemiCrack, ajuda «+3 moviments»: un rellotge amb un més. */
export const MovesIcon = () => (
  <Icon>
    <circle cx="10.5" cy="13" r="7" />
    <path d="M10.5 9.5V13l2.5 1.6" />
    <path d="M18.5 3v5M16 5.5h5" />
  </Icon>
);

/** RemiCrack: un regal (el regal del dia). */
export const GiftIcon = () => (
  <Icon>
    <rect x="3.5" y="9" width="17" height="11.5" rx="1.5" />
    <path d="M2.8 9h18.4M12 9v11.5" />
    <path d="M12 9c-1.5-3.5-5.5-4.5-5.5-2S10 9 12 9c1.5-3.5 5.5-4.5 5.5-2S14 9 12 9Z" />
  </Icon>
);

/** RemiCrack: una explosió (el bàner de l'inici). */
export const BurstIcon = () => (
  <Icon>
    <path d="M12 2.5l1.9 5.2 5.1-2.3-2.3 5.1 5.2 1.9-5.2 1.9 2.3 5.1-5.1-2.3L12 22l-1.9-5.2-5.1 2.3 2.3-5.1L2.1 12l5.2-1.9-2.3-5.1 5.1 2.3Z" />
  </Icon>
);

/** Instal·lar l'app: un mòbil amb una fletxa cap avall. */
export const InstallIcon = () => (
  <Icon>
    <rect x="6" y="2.5" width="12" height="19" rx="2.5" />
    <path d="M12 7v8M8.8 12 12 15.2 15.2 12" />
    <line x1="10.5" y1="18.6" x2="13.5" y2="18.6" />
  </Icon>
);

/**
 * Dos daus: el tauler a l'atzar del camí del RemiCrack.
 * Amb farciment blanc i el color del botó per als punts.
 */
export function DausIcon() {
  return (
    <svg className="rc-daus-icona" viewBox="0 0 32 32" aria-hidden="true">
      <g transform="rotate(-12 11 18)">
        <rect x="2.5" y="9.5" width="15" height="15" rx="3.6" fill="#fff" stroke="currentColor" strokeWidth="1.8" />
        <circle cx="6.6" cy="13.6" r="1.5" fill="currentColor" />
        <circle cx="10" cy="17" r="1.5" fill="currentColor" />
        <circle cx="13.4" cy="20.4" r="1.5" fill="currentColor" />
      </g>
      <g transform="rotate(14 22 13)">
        <rect x="14.5" y="5.5" width="15" height="15" rx="3.6" fill="#fff" stroke="currentColor" strokeWidth="1.8" />
        <circle cx="18.6" cy="9.6" r="1.5" fill="currentColor" />
        <circle cx="25.4" cy="9.6" r="1.5" fill="currentColor" />
        <circle cx="18.6" cy="16.4" r="1.5" fill="currentColor" />
        <circle cx="25.4" cy="16.4" r="1.5" fill="currentColor" />
      </g>
    </svg>
  );
}

export const RemipontsIcon = () => (
  <Icon>
    <path d="M2 12Q12 2 22 12M2 15Q12 5 22 15M4 14v4m16-4v4M2 20q2.5-2 5 0t5 0 5 0 5 0" />
  </Icon>
);

export const RemicodiIcon = () => (
  <Icon>
    <path d="M7.5 10V7.5a4.5 4.5 0 0 1 9 0V10" />
    <rect x="4" y="10" width="16" height="11" rx="2.5" />
    <circle cx="8" cy="15.5" r="0.9" fill="currentColor" stroke="none" />
    <circle cx="10.7" cy="15.5" r="0.9" fill="currentColor" stroke="none" />
    <circle cx="13.3" cy="15.5" r="0.9" fill="currentColor" stroke="none" />
    <circle cx="16" cy="15.5" r="0.9" fill="currentColor" stroke="none" />
  </Icon>
);

export const RemisospitaIcon = () => (
  <Icon>
    <circle cx="12" cy="12" r="9" />
    <path d="M7.5 12h9M12 7.5v9" />
  </Icon>
);

export const TogansIcon = () => (
  <Icon>
    <path d="M4 5v4a3 3 0 0 0 3 3h8a3 3 0 0 1 3 3v6m-4-4 4 4 4-4" />
    <circle cx="4" cy="4" r="2" />
  </Icon>
);

export const RemisaltsIcon = () => (
  <Icon>
    <path d="M4 17C4 7 13 7 13 15m-3-3 3 3 3-3" />
    <path d="M2 21h5m4 0h5m4 0h2" />
  </Icon>
);

export const RemicollesIcon = () => (
  <Icon>
    <rect x="2" y="3" width="20" height="7" rx="3.5" />
    <path d="M7 6.5h.1M12 6.5h.1M17 6.5h.1M5.5 14H10a3 3 0 0 1 3 3v.5h5.500a2 2 0 0 1 0 4H12a3 3 0 0 1-3-3V18H5.500a2 2 0 0 1 0-4Z" />
  </Icon>
);

export const RemipilesIcon = () => (
  <Icon>
    <path d="M3 4v14a2 2 0 0 0 2 2h4a2 2 0 0 0 2-2V4M13 4v14a2 2 0 0 0 2 2h4a2 2 0 0 0 2-2V4" />
    <path d="M6 16h2M6 12h2M6 8h2M16 16h2" />
  </Icon>
);

export const RemiventIcon = () => (
  <Icon>
    <path d="M2 9h12a3 3 0 1 0-3-3M2 13h16a3 3 0 1 1-3 3M2 17h7a2 2 0 1 1-2 2" />
  </Icon>
);

export const RemipinyaIcon = () => (
  <Icon>
    <path d="M12 2v3M12 5c5 0 8 3.5 8 8s-3.5 9-8 9-8-4.5-8-9 3-8 8-8Z" />
    <path d="M5 10.5c2 2 4.5 2 7 0 2.5 2 5 2 7 0M4.5 16c2.5 1.5 5 1.3 7.5-.5 2.5 1.800 5 2 7.5.5" />
  </Icon>
);

export const RemisardanaIcon = () => (
  <Icon>
    <circle cx="12" cy="12" r="7.5" strokeDasharray="3.85 4" />
    <path d="M12 4.5h.1M18.5 8.3h.1M18.5 15.8h.1M12 19.5h.1M5.5 15.8h.1M5.5 8.3h.1" strokeWidth="4.5" />
  </Icon>
);

export const RemitruitaIcon = () => (
  <Icon>
    <path d="M3 15.5h12.5a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4zM15.5 16h6" />
    <path d="M5.5 11.7h7.5" strokeWidth="3" />
    <path d="M4.5 7.5C6 3.5 12 3 14.5 7M15 3.5V7.3h-3.8" />
  </Icon>
);

export const RemierugaIcon = () => (
  <Icon>
    <circle cx="17.5" cy="10.5" r="4" /><circle cx="11" cy="14.5" r="3.5" /><circle cx="5" cy="16" r="3" />
    <path d="M16.3 6.7Q16 4 13.8 3.5M19 6.8Q19.5 4 21.5 3.5M16.7 10.3v.01M19 10.3v.01" />
  </Icon>
);

export const RemimollIcon = () => (
  <Icon>
    <path d="M3 14.5h18l-2.4 5H5.4zM6.5 14.5v-5h5v5M11.5 14.5v-5h5v5M9 9.5v-5h5v5" />
    <path d="M2 22q2-1.4 4 0t4 0 4 0 4 0 4 0" />
  </Icon>
);

export const RemihortIcon = () => (
  <Icon>
    <path d="M3 21v-9h4v9M10 21v-6h4v6M17 21v-3h4v3" />
    <path d="M5 8.5C7 3 16.5 2.5 19 13m-3-2.5 3 2.5 1.8-3.4" />
  </Icon>
);

export const RemiplecIcon = () => (
  <Icon>
    <path d="M12 6.5H4V21h8M12 6.5 19.5 3v14.5L12 21z" />
    <path d="M7 11h2.5M7 14h2.5" />
  </Icon>
);

export const RemigraonsIcon = () => (
  <Icon>
    <path d="M2 19h6v-5h6V9h6V4M3 10l6-6m-5 0h5v5" />
  </Icon>
);
