import { useEffect, useRef, useState } from 'react';
import { CloseButton, useEscapeToClose } from '../components/CloseButton';
import { ResetIcon, SettingsIcon } from '../components/icons';
import { GameAudioSettings } from '../components/GameAudioSettings';
import { guidesEnabled, setGuides } from '../state/gesturePrefs';
import { SettingsGroup, SettingsPanel, SettingsRow, Switch } from '../components/SettingsPanel';
import type { ProfileHandle } from '../state/useProfile';
import type { TileStyle } from '../state/useTileStyle';

interface Props {
  handle: ProfileHandle;
  onBack(): void;
  tileStyle: TileStyle;
  onTileStyle(style: TileStyle): void;
}

/** Preferències generals del dispositiu. */
export function SettingsScreen({ handle, onBack, tileStyle, onTileStyle }: Props) {
  useEscapeToClose(onBack);
  const [confirmReset, setConfirmReset] = useState(false);
  const [guides, setGuideState] = useState(guidesEnabled);
  const [guideMessage, setGuideMessage] = useState('');
  const panel = useRef<HTMLElement>(null);
  useEffect(() => {
    window.scrollTo(0, 0);
    panel.current?.focus({ preventScroll: true });
  }, []);
  function navigate(id: string) {
    const group = panel.current?.querySelector<HTMLElement>('#cfg-' + id);
    group?.focus({ preventScroll: true });
    group?.scrollIntoView({ block: 'start' });
  }
  function changeGuides(on: boolean) {
    try {
      setGuides(on);
      setGuideState(on);
      setGuideMessage(on && matchMedia('(prefers-reduced-motion: reduce)').matches
        ? 'Les demostracions queden en pausa mentre tinguis el moviment reduït activat.'
        : on ? 'Es repetiran les demostracions quan obris els minijocs.' : '');
    } catch {
      setGuideMessage('No s’ha pogut desar la preferència.');
    }
  }
  if (!handle.profile) return null;

  return (
    <section className="card configuracio-pantalla" ref={panel} tabIndex={-1}>
      <header className="cfg-header">
        <div className="franja-fitxes" aria-hidden="true" />
        <div className="configuracio-cap">
          <h2>
            <SettingsIcon />
            Configuració
          </h2>
          <CloseButton onClose={onBack} label="Tanca la configuració" />
        </div>

        <nav className="cfg-nav" aria-label="Apartats de configuració">
          {['Aspecte', 'So', 'Partida', 'Dades'].map(label => (
            <button key={label} type="button" onClick={() => navigate(label.toLowerCase())}>{label}</button>
          ))}
        </nav>
      </header>

      <SettingsPanel tileStyle={tileStyle} onTileStyle={onTileStyle} general audio={<GameAudioSettings />}>
        <SettingsRow label="Indicacions" hint="Mostra els gestos les dues primeres vegades que obres cada minijoc.">
          <Switch label="Indicacions" on={guides} onChange={changeGuides} />
          {guides && <button className="secondary" type="button" onClick={() => changeGuides(true)}>Repeteix</button>}
        </SettingsRow>
        {guideMessage && <p className="cfg-fila small" role="status">{guideMessage}</p>}
      </SettingsPanel>

      <SettingsGroup title="Dades" id="cfg-dades">
        <button type="button" className="cfg-fila cfg-enllac perill" onClick={() => setConfirmReset(true)} aria-expanded={confirmReset}>
          <span className="cfg-icona" aria-hidden="true">
            <ResetIcon />
          </span>
          <span className="cfg-nom">
            <strong>Reinicia el perfil</strong>
            <small>Esborra el nivell i l’historial d’aquest aparell</small>
          </span>
        </button>
        {confirmReset && (
          <div className="cfg-confirma" role="group" aria-label="Confirma el reinici">
            <span>Segur que vols esborrar el perfil i tot l’historial?</span>
            <button type="button" className="danger" onClick={() => void handle.reset().then(() => setConfirmReset(false))}>
              Sí, esborra’l
            </button>
            <button type="button" className="secondary" onClick={() => setConfirmReset(false)}>
              No, deixa’l
            </button>
          </div>
        )}
      </SettingsGroup>
      <p className="cfg-peu">Remigi · El Tauler · versió {__REMIGI_BUILD__}</p>
    </section>
  );
}
