import { useEffect, useRef, useState } from 'react';
import { useCloudContext } from '../cloud/useCloud';
import { CloseButton, useEscapeToClose } from '../components/CloseButton';
import { GoogleMark } from '../components/GoogleAccount';
import { BookIcon, ChevronIcon, CloudIcon, HistoryIcon, ResetIcon, SettingsIcon } from '../components/icons';
import { PlayerAvatar } from '../components/PlayerAvatar';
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
  /** Obre el tutorial de com es juga. */
  onTutorial?(): void;
  /** Obre el perfil amb l'historial. */
  onHistory?(): void;
}

/**
 * La configuració general de l'app, una sola per a tot el Remigi: el compte
 * (nom i sincronització amb Google), l'aspecte, la partida, el so, l'ajuda i
 * les dades. S'obre amb la roda de l'inici, del repte i de la lliga; a la
 * partida, el menú del jugador en porta la mateixa part de joc.
 */
export function SettingsScreen({ handle, onBack, tileStyle, onTileStyle, onTutorial, onHistory }: Props) {
  /* Amb el tutorial obert a sobre, Esc només tanca el tutorial. */
  useEscapeToClose(() => {
    if (!document.querySelector('.tuto')) onBack();
  });
  const cloud = useCloudContext();
  const profile = handle.profile;
  const [name, setName] = useState(profile?.name ?? '');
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
  if (!profile) return null;
  const synced = Boolean(cloud?.user);
  const nameChanged = name.trim() !== '' && name.trim() !== profile.name;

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
          {['Aspecte', 'So', 'Partida', 'Compte', 'Ajuda'].map(label => (
            <button key={label} type="button" onClick={() => navigate(label.toLowerCase())}>{label}</button>
          ))}
        </nav>
      </header>

      <SettingsPanel tileStyle={tileStyle} onTileStyle={onTileStyle} general audio={<GameAudioSettings />} />

      <div className="cfg-extra">
        <SettingsGroup title="Compte" id="cfg-compte">
          <div className="cfg-compte">
            <PlayerAvatar name={profile.name} config={false} />
            <span className="cfg-compte-text">
              <strong>{profile.name}</strong>
              <span className={synced ? 'cfg-sync fet' : 'cfg-sync'}>
                <CloudIcon done={synced} />
                {synced ? 'Connectat amb Google' : cloud?.checking ? 'Comprovant el compte…' : 'Només en aquest aparell'}
              </span>
            </span>
            {cloud && !cloud.checking && (
              synced ? (
                <button
                  type="button"
                  className="secondary"
                  onClick={() => {
                    if (window.confirm('Vols sortir del compte de Google? El que tens en aquest aparell es queda.')) cloud.signOut();
                  }}
                >
                  Surt del compte
                </button>
              ) : (
                <button type="button" className="secondary cfg-google" onClick={cloud.signIn}>
                  <GoogleMark />
                  Entra amb Google
                </button>
              )
            )}
          </div>
          {!synced && (
            <p className="cfg-fila cfg-avis muted small">
              Entra amb Google per sincronitzar el progrés i publicar automàticament els resultats dels reptes diaris.
            </p>
          )}
          <SettingsRow label="Nom" hint="Nom públic a les classificacions" stack>
            <form
              className="cfg-nom-camp"
              onSubmit={(event) => {
                event.preventDefault();
                if (nameChanged) void handle.setName(name);
              }}
            >
              <input aria-label="El teu nom" value={name} maxLength={24} onChange={(event) => setName(event.target.value)} />
              <button type="submit" disabled={!nameChanged}>
                Desa
              </button>
            </form>
          </SettingsRow>
          {cloud?.error && (
            <p className="cfg-fila points-negative small" role="alert">
              {cloud.error}
            </p>
          )}
        </SettingsGroup>

        <SettingsGroup title="Ajuda" id="cfg-ajuda">
          <SettingsRow label="Mà guia" hint="Mostra els gestos les dues primeres vegades que obres cada minijoc.">
            <Switch label="Mà guia" on={guides} onChange={changeGuides} />
            {guides && <button className="secondary" type="button" onClick={() => changeGuides(true)}>Repeteix</button>}
          </SettingsRow>
          {guideMessage && <p className="cfg-fila small" role="status">{guideMessage}</p>}
          {onTutorial && (
            <button type="button" className="cfg-fila cfg-enllac" onClick={onTutorial}>
              <span className="cfg-icona" aria-hidden="true">
                <BookIcon />
              </span>
              <span className="cfg-nom">
                <strong>Com es juga</strong>
                <small>Practica grups, escales i l’obertura</small>
              </span>
              <ChevronIcon />
            </button>
          )}
          {onHistory && (
            <button type="button" className="cfg-fila cfg-enllac" onClick={onHistory}>
              <span className="cfg-icona" aria-hidden="true">
                <HistoryIcon />
              </span>
              <span className="cfg-nom">
                <strong>Historial</strong>
                <small>La teva habilitat i les partides que has jugat</small>
              </span>
              <ChevronIcon />
            </button>
          )}
        </SettingsGroup>

        <SettingsGroup title="Dades">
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

      </div>
      <p className="cfg-peu">Remigi · El Tauler · versió {__REMIGI_BUILD__}</p>
    </section>
  );
}
