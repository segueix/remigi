import { useEffect, useRef, type ReactNode } from 'react';
import { useMusicPrefs } from '../musica/useMusicPrefs';
import { pianoEngine } from '../piano/motor';
import type { Edat } from '../piano/perfils';
import { AgePicker } from './AgeAvatars';
import { THEME_OPTIONS, useTheme, type ThemeChoice } from '../state/theme';
import type { TileStyle } from '../state/useTileStyle';
import { TURN_OPTIONS, useTurnSeconds } from '../state/useTurnSeconds';
import { ColorShape } from './TileView';
import { RemiCrackGraphics } from './RemiCrackGraphics';
import './Settings.css';

const THEME_LABELS: Record<ThemeChoice, string> = { auto: 'Automàtic', light: 'Clar', dark: 'Fosc' };

interface Props {
  tileStyle: TileStyle;
  onTileStyle(style: TileStyle): void;
  /**
   * Fora dels jocs (la configuració general): en tocar un retrat, sona una
   * mostra de la música per a aquella edat mentre la pantalla és oberta.
   */
  general?: boolean;
  audio?: ReactNode;
  children?: ReactNode;
}

/** Un grup de la configuració: el títol petit a sobre i les files en una capsa. */
export function SettingsGroup({ title, children, id }: { title: string; children: ReactNode; id?: string }) {
  return (
    <div className="cfg-bloc" id={id} tabIndex={id ? -1 : undefined}>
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

export function Volume({ label, value, onChange }: { label: string; value: number; onChange(value: number): void }) {
  return (
    <label className="cfg-fila cfg-volum">
      <span>Volum</span>
      <input type="range" min="0" max="100" value={value} aria-label={label} aria-valuetext={value + ' %'}
        onChange={event => onChange(event.target.valueAsNumber)} />
      <span>{value} %</span>
    </label>
  );
}

/** Preferències compartides entre la configuració general i el menú de partida. */
export function SettingsPanel({ tileStyle, onTileStyle, general, audio, children }: Props) {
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
  const audible = music.on && music.volume > 0;
  useEffect(() => {
    // També si s'ha apagat la música des d'una altra pestanya.
    if (!audible && previewing.current) {
      previewing.current = false;
      pianoEngine().release('dia');
    }
  }, [audible]);
  useEffect(() => {
    if (previewing.current) pianoEngine().setVolume(music.volume);
  }, [music.volume]);
  const chooseAge = (edat: Edat) => {
    setMusic({ ...music, edat });
    if (!general || !audible) return;
    // Si no sona cap joc, una mostra (la de la partida del dia) per sentir com és.
    const engine = pianoEngine();
    if (previewing.current || !engine.playing()) {
      previewing.current = true;
      engine.claim({ joc: 'dia', edat, volume: music.volume, variant: 'mostra' });
    }
  };
  return (
    <section className="cfg" aria-label="Configuració">
      <SettingsGroup title="Aspecte" id={general ? "cfg-aspecte" : undefined}>
        <SettingsRow label="Tema" hint="«Automàtic» segueix el sistema">
          <span className="segmentat" role="group" aria-label="Mode clar o fosc">
            {THEME_OPTIONS.map((option) => (
              <button key={option} type="button" aria-pressed={theme === option} onClick={() => setTheme(option)}>
                {THEME_LABELS[option]}
              </button>
            ))}
          </span>
        </SettingsRow>
        {/* L'aspecte de les fitxes es tria mirant, amb una mostra de cada. */}
        <SettingsRow label="Fitxes" hint="Fons de color o de crema">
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
        {general && (
          <SettingsRow label="Gràfics del RemiCrack" hint="Si les animacions van a batzegades, tria «Lleugers»." stack>
            <RemiCrackGraphics label="Gràfics del RemiCrack" />
          </SettingsRow>
        )}
      </SettingsGroup>

      <SettingsGroup title="Música i aparença" id={general ? "cfg-so" : undefined}>
        <div className="cfg-fila cfg-fila-edats">
          <AgePicker value={music.edat} onChange={chooseAge} />
          <small>Tria un retrat per canviar la paleta i el ritme del piano.</small>
        </div>
        <SettingsRow label="Música" hint="Piano del Remigi, els reptes i la TV">
          <Switch
            label="Música"
            on={audible}
            onChange={(on) => setMusic({ ...music, on, volume: music.volume > 0 ? music.volume : 60 })}
          />
        </SettingsRow>
        <Volume label="Volum de la música" value={music.volume}
          onChange={volume => setMusic({ ...music, volume, on: volume > 0 })} />
        {audio}
      </SettingsGroup>

      {/*
        * El temps de cada torn es canvia en calent (no espera cap partida
        * nova) perquè es vegi de seguida al rellotge de la taula. Quan
        * s'acaba, el que tinguessis a mig col·locar es desfà i robes.
        */}
      <SettingsGroup title="Partida" id={general ? "cfg-partida" : undefined}>
        <SettingsRow label="Temps per torn" hint="En acabar el temps, robes una fitxa" stack>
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
        {children}
      </SettingsGroup>
    </section>
  );
}
