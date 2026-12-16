import { useState } from 'react';
import { useCloudContext } from '../cloud/useCloud';
import { CloseButton, useEscapeToClose } from '../components/CloseButton';
import { GoogleMark } from '../components/GoogleAccount';
import { BookIcon, ChevronIcon, CloudIcon, HistoryIcon, ResetIcon, SettingsIcon } from '../components/icons';
import { PlayerAvatar } from '../components/PlayerAvatar';
import { SettingsGroup, SettingsPanel, SettingsRow } from '../components/SettingsPanel';
import type { ProfileHandle } from '../state/useProfile';
import type { TileStyle } from '../state/useTileStyle';

interface Props {
  handle: ProfileHandle;
  onBack(): void;
  tileStyle: TileStyle;
  onTileStyle(style: TileStyle): void;
  /** Obre la música infinita. */
  onMusic?(): void;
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
export function SettingsScreen({ handle, onBack, tileStyle, onTileStyle, onMusic, onTutorial, onHistory }: Props) {
  /* Amb el tutorial obert a sobre, Esc només tanca el tutorial. */
  useEscapeToClose(() => {
    if (!document.querySelector('.tuto')) onBack();
  });
  const cloud = useCloudContext();
  const profile = handle.profile;
  const [name, setName] = useState(profile?.name ?? '');
  const [confirmReset, setConfirmReset] = useState(false);
  if (!profile) return null;
  const synced = Boolean(cloud?.user);
  const nameChanged = name.trim() !== '' && name.trim() !== profile.name;

  return (
    <section className="card configuracio-pantalla">
      <div className="franja-fitxes" aria-hidden="true" />
      <div className="configuracio-cap">
        <h2>
          <SettingsIcon />
          Configuració
        </h2>
        <CloseButton onClose={onBack} label="Tanca la configuració" />
      </div>

      <SettingsGroup title="Compte">
        <div className="cfg-compte">
          <PlayerAvatar name={profile.name} config={false} />
          <span className="cfg-compte-text">
            <strong>{profile.name}</strong>
            <span className={synced ? 'cfg-sync fet' : 'cfg-sync'}>
              <CloudIcon done={synced} />
              {synced ? 'Sincronitzat amb Google' : 'Només en aquest aparell'}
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
            Amb Google, el teu nivell, les ratxes i els rècords et segueixen a qualsevol aparell i surts a les classificacions.
          </p>
        )}
        <SettingsRow label="Nom" hint="El que veuen els altres a les classificacions" stack>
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

      <SettingsPanel tileStyle={tileStyle} onTileStyle={onTileStyle} onMusic={onMusic} preview />

      <SettingsGroup title="Ajuda">
        {onTutorial && (
          <button type="button" className="cfg-fila cfg-enllac" onClick={onTutorial}>
            <span className="cfg-icona" aria-hidden="true">
              <BookIcon />
            </span>
            <span className="cfg-nom">
              <strong>Com es juga</strong>
              <small>El tutorial, pas a pas, i totes les maneres de jugar</small>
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

      <p className="cfg-peu">Remigi · El Tauler · versió {__REMIGI_BUILD__}</p>
    </section>
  );
}
