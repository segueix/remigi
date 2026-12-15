import { useId } from 'react';
import { ArrowIcon, PlayIcon, TvIcon } from '../components/icons';
import { latestText, type TvSummary } from '../tv/banner';
import './TvBanner.css';

/**
 * La taula de la pantalla: un grup de sets i una escala de taronges on entra
 * l'última fitxa, com si fos la jugada que es torna a veure.
 */
const PANTALLA: { color: 'red' | 'blue' | 'black' | 'orange'; value: number; entra?: boolean }[][] = [
  [
    { color: 'red', value: 7 },
    { color: 'blue', value: 7 },
    { color: 'black', value: 7 },
  ],
  [
    { color: 'orange', value: 3 },
    { color: 'orange', value: 4 },
    { color: 'orange', value: 5, entra: true },
  ],
];

interface Props {
  summary: TvSummary;
  onOpen(): void;
}

/**
 * La Remigi TV a l'inici: un estudi de televisió amb el llum vermell d'antena.
 * A la dreta, un televisor: amb partides, la repetició sobre el feltre i el
 * rètol de l'Èlia i en Grau; sense, la carta d'ajust amb els colors de les
 * fitxes. Diu quantes partides queden per revisar, com va anar la darrera i
 * les estrelles dels jeroglífics. Tot el bàner és un botó.
 */
export function TvBanner({ summary, onOpen }: Props) {
  const { revisions, pending, latest, stars } = summary;
  const active = revisions > 0;
  const describe = useId();
  const text =
    pending > 0
      ? `${pending === 1 ? 'Tens 1 partida per revisar' : `Tens ${pending} partides per revisar`}. L’Èlia i en Grau comenten les teves jugades i t’aturen als jeroglífics.`
      : active
        ? 'Repassa les teves partides amb l’Èlia i en Grau i resol els jeroglífics per guanyar estrelles.'
        : 'S’activarà quan acabis una partida: lliga, partida del dia, repte o lliure.';

  return (
    <button
      type="button"
      className={active ? 'tv-banner activa' : 'tv-banner'}
      onClick={onOpen}
      aria-label="Obre la Remigi TV"
      aria-describedby={describe}
    >
      <span className="bn-cap">
        <span className="bn-cap-icona" aria-hidden="true">
          <TvIcon />
        </span>
        <span className="bn-kicker">Repeticions comentades</span>
      </span>

      <strong className="tv-banner-titol">
        Remigi <span className="tv-banner-tv">TV</span>
      </strong>

      <span className="tv-banner-text" id={describe}>
        {text}
        {latest && (
          <span className="tv-banner-darrera">
            <span className="tv-banner-darrera-etiqueta">Darrera partida</span> {latestText(latest)}
          </span>
        )}
      </span>

      <span className="tv-banner-meta">
        <span className="tv-banner-estrelles" aria-label={`${stars} estrelles`}>
          <span className="tv-banner-estrella" aria-hidden="true">
            ★
          </span>{' '}
          {stars} {stars === 1 ? 'estrella' : 'estrelles'}
        </span>
        {active && (
          <span className="tv-banner-revisions">
            {revisions} {revisions === 1 ? 'revisió' : 'revisions'}
          </span>
        )}
      </span>

      <span className="tv-tele" aria-hidden="true">
        <span className="tv-tele-antena" />
        <span className="tv-tele-caixa">
          <span className="tv-tele-pantalla">
            {active ? (
              <>
                <span className="tv-tele-rec">
                  <span className="tv-tele-punt" /> Repetició
                </span>
                <span className="tv-tele-taula">
                  {PANTALLA.map((row, r) => (
                    <span key={r} className="tv-tele-fila">
                      {row.map((tile) => (
                        <span
                          key={`${tile.color}-${tile.value}`}
                          className={`tile tile-${tile.color} tv-tele-fitxa${tile.entra ? ' entra' : ''}`}
                        >
                          {tile.value}
                        </span>
                      ))}
                    </span>
                  ))}
                </span>
                <span className="tv-tele-rotol">
                  <b>Èlia</b> i <b>Grau</b>
                </span>
              </>
            ) : (
              <span className="tv-tele-carta">
                <span className="vermell" />
                <span className="blau" />
                <span className="negre" />
                <span className="taronja" />
                <span className="tv-tele-carta-text">Aviat</span>
              </span>
            )}
          </span>
          <span className="tv-tele-llum" />
        </span>
        {pending > 0 && <span className="tv-tele-noves">{pending}</span>}
      </span>

      <span className="tv-banner-cta" aria-hidden="true">
        <PlayIcon />
        <span>{pending > 1 ? 'Mira-les' : pending === 1 ? 'Mira-la' : active ? 'Mira' : 'Obre'}</span>
        <ArrowIcon />
      </span>
    </button>
  );
}
