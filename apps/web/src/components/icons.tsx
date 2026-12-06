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

/** La música de fons: una corxera doble. */
export const MusicIcon = ({ off }: { off?: boolean }) => (
  <Icon>
    <path d="M9 17.5V5.5l10-2v12" />
    <circle cx="6.5" cy="17.5" r="2.5" />
    <circle cx="16.5" cy="15.5" r="2.5" />
    {off && <line x1="3.5" y1="3.5" x2="20.5" y2="20.5" />}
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
