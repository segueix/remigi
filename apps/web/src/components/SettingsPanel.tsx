import { useEffect, useRef, type ReactNode } from 'react';
import { useMusicPrefs } from '../musica/useMusicPrefs';
import { pianoEngine } from '../piano/motor';
import type { Edat } from '../piano/perfils';
import { AgePicker } from './AgeAvatars';
import { THEME_OPTIONS, useTheme, type ThemeChoice } from '../state/theme';
import type { TileStyle } from '../state/useTileStyle';
import { TURN_OPTIONS, useTurnSeconds } from '../state/useTurnSeconds';
import { ChevronIcon, MusicIcon } from './icons';
import { ColorShape } from './TileView';
import './Settings.css';

const THEME_LABELS: Record<ThemeChoice, string> = { auto: 'Automàtic', light: 'Clar', dark: 'Fosc' };

interface Props {
  tileStyle: TileStyle;
  onTileStyle(style: TileStyle): void;
  /** Obre la música infinita (només a la configuració general). */
  onMusic?(): void;
  /**
   * Fora dels jocs (la configuració general): en tocar un retrat, sona una
   * mostra de la música per a aquella edat mentre la pantalla és oberta.
   */
  preview?: boolean;
}

/** Un grup de la configuració: el títol petit a sobre i les files en una capsa. */
export function SettingsGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="cfg-bloc">
      <h3 className="cfg-titol">{title}</h3>
      <div className="cfg-grup">{children}</div>
    </div>
  );
}

/** Una fila: el nom (i, si cal, una ajuda curta) a l'esquerra i el control a la dreta. */
export function SettingsRow({ label, hint, children, stack }: { label: string; hint?: string; children: ReactNode; stack?: boolean }) {
  return (
    <div className={stack ? 'cfg-fila apilada' : 'cfg-fila'}>
      <span className="cfg-nom">
        <strong>{label}</strong>
        {hint && <small>{hint}</small>}
      </span>
      <span className="cfg-control">{children}</span>
    </div>
  );
}

/** Un interruptor (sí o no), amb el rol de commutador per als lectors de pantalla. */
export function Switch({ on, onChange, label }: { on: boolean; onChange(next: boolean): void; label: string }) {
  return (
    <button type="button" role="switch" className="cfg-interruptor" aria-checked={on} aria-label={label} onClick={() => onChange(!on)}>
      <span aria-hidden="true" />
    </button>
  );
}

/**
 * La configuració de l'aparell, la mateixa a tot arreu: a la pantalla de
 * Configuració (roda de l'inici, del repte i de la lliga) i al menú del
 * jugador dins la partida. Aspecte, temps per torn i música entre partides.
 * Tot s'aplica de seguida, també a la partida que jugues ara (la música
 * canvia a la peça de la nova edat al moment). Els controls
 * propis d'un joc (la música del Tretigis, el so del RemiDoku…) viuen a la
 * capçalera de cada joc, amb el mateix botó.
 */
export function SettingsPanel({ tileStyle, onTileStyle, onMusic, preview }: Props) {
  const [theme, setTheme] = useTheme();
  const [turnSeconds, setTurnSeconds] = useTurnSeconds();
  const [music, setMusic] = useMusicPrefs();
  const previewing = useRef(false);
  useEffect(
    () => () => {
      if (previewing.current) pianoEngine().release('dia');
    },
    [],
  );
  const chooseAge = (edat: Edat) => {
    const next = { ...music, edat, on: true, volume: music.volume > 0 ? music.volume : 60 };
    setMusic(next);
    // Si no sona cap joc, una mostra (la de la partida del dia) per sentir com és.
    const engine = pianoEngine();
    if (preview && (previewing.current || !engine.playing())) {
      previewing.current = true;
      engine.claim({ joc: 'dia', edat, volume: next.volume, variant: 'mostra' });
    }
  };
  return (
    <section className="cfg" aria-label="Configuració">
      <SettingsGroup title="Aspecte">
        <SettingsRow label="Tema" hint="Automàtic segueix el del sistema">
          <span className="segmentat" role="group" aria-label="Mode clar o fosc">
            {THEME_OPTIONS.map((option) => (
              <button key={option} type="button" aria-pressed={theme === option} onClick={() => setTheme(option)}>
                {THEME_LABELS[option]}
              </button>
            ))}
          </span>
        </SettingsRow>
        {/* L'aspecte de les fitxes es tria mirant, amb una mostra de cada. */}
        <SettingsRow label="Fitxes" hint="De color o de crema">
          <span className="cfg-mostres" role="group" aria-label="Aspecte de les fitxes">
            <button
              type="button"
              className="mostra-fitxa fitxes-inverses"
              aria-pressed={tileStyle === 'invers'}
              aria-label="Fitxes de color amb el número i la forma en blanc"
              onClick={() => onTileStyle('invers')}
            >
              <span className="tile tile-red mostra" aria-hidden="true">
                7
                <ColorShape color="red" />
              </span>
            </button>
            <button
              type="button"
              className="mostra-fitxa classica"
              aria-pressed={tileStyle === 'classic'}
              aria-label="Fitxes de crema amb el número i la forma de color"
              onClick={() => onTileStyle('classic')}
            >
              <span className="tile tile-red mostra" aria-hidden="true">
                7
                <ColorShape color="red" />
              </span>
            </button>
          </span>
        </SettingsRow>
      </SettingsGroup>

      {/*
        * El temps de cada torn es canvia en calent (no espera cap partida
        * nova) perquè es vegi de seguida al rellotge de la taula. Quan
        * s'acaba, el que tinguessis a mig col·locar es desfà i robes.
        */}
      <SettingsGroup title="Partida">
        <SettingsRow label="Temps per torn" hint="Quan s’acaba, robes" stack>
          <span className="segmentat" role="group" aria-label="Temps per torn">
            {TURN_OPTIONS.map((option) => (
              <button key={option} type="button" aria-pressed={turnSeconds === option} onClick={() => setTurnSeconds(option)}>
                {option} s
              </button>
            ))}
            <button type="button" aria-pressed={turnSeconds === null} onClick={() => setTurnSeconds(null)}>
              Sense límit
            </button>
          </span>
        </SettingsRow>
      </SettingsGroup>

      <SettingsGroup title="So">
        <SettingsRow label="Música">
          <Switch
            label="Música"
            on={music.on}
            onChange={(on) => {
              setMusic({ ...music, on, volume: music.volume > 0 ? music.volume : 60 });
              if (!on && previewing.current) {
                previewing.current = false;
                pianoEngine().release('dia');
              }
            }}
          />
        </SettingsRow>
        <div className="cfg-fila cfg-fila-edats">
          <AgePicker value={music.edat} onChange={chooseAge} />
        </div>
        {onMusic && (
          <button type="button" className="cfg-fila cfg-enllac" onClick={onMusic}>
            <span className="cfg-icona" aria-hidden="true">
              <MusicIcon />
            </span>
            <span className="cfg-nom">
              <strong>Música infinita</strong>
              <small>Les peces que l’app ha compost per a tu</small>
            </span>
            <ChevronIcon />
          </button>
        )}
      </SettingsGroup>
    </section>
  );
}
