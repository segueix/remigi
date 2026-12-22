import { useState } from 'react';
import { dayKey } from '../dia/daily';
import { STORE_KEY as doku, loadStore as loadDoku } from '../remidoku/diari';
import { STORE_KEY as stairs } from '../remigraons/progress';
import { STORE_KEY as togans, previousSound } from '../togans/progress';
import { STORE_KEY as salts } from '../remisalts/progress';
import { STORE_KEY as colles } from '../remicolles/progress';
import { STORE_KEY as piles } from '../remipiles/progress';
import { STORE_KEY as vent } from '../remivent/progress';
import { STORE_KEY as pinya } from '../remipinya/progress';
import { STORE_KEY as ponts } from '../remiponts/desat';
import { STORE_KEY as codi, loadStore as loadCodi } from '../remicodi/desat';
import { series as sospita } from '../remisospita/progress';
import { STORE_KEY as quatre } from '../remiquatre/desat';
import { STORE_KEY as glyph } from '../remiglific/desat';
import { STORE_KEY as crack } from '../remicrackdia/desat';
import { musicOn, musicVolume, setMusicOn, setMusicVolume } from '../remicrack/nadala';
import { soundOn, setSoundOn } from '../remicrack/so';
import { readSoundSettings, saveSoundSettings } from '../tretigis/so';
import { SpeakerIcon } from './icons';
import { SettingsRow, Switch, Volume } from './SettingsPanel';

const games = [
  { key: doku, label: 'RemiDoku', legacy: loadDoku },
  { key: quatre, label: 'RemiQuatre' },
  { key: glyph, label: 'RemiGlífic' },
  { key: ponts, label: 'RemiPonts' },
  { key: codi, label: 'RemiCodi', legacy: loadCodi },
  { key: stairs, label: 'RemiGraons' },
  { key: togans, label: 'Togans', legacy: previousSound },
  { key: salts, label: 'RemiSalts' },
  { key: colles, label: 'RemiColles' },
  { key: piles, label: 'RemiPiles' },
  { key: vent, label: 'RemiVent' },
  { key: pinya, label: 'RemiPinya' },
  { key: sospita.STORE_KEY, label: 'RemiSospita' },
  { key: crack, label: 'RemiCrack del dia' },
] as const;

// Canviem només el camp de so del desat actual, sense reconstruir ni
// filtrar l'historial. Si encara no hi és, respectem la migració del joc.
function readGame(game: typeof games[number]) {
  const raw = localStorage.getItem(game.key);
  if (!raw) return 'legacy' in game ? game.legacy(dayKey()) : {};
  const data = JSON.parse(raw);
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('Desat invàlid');
  return data;
}

function readAudio() {
  const effects = games.map(game => {
    try { return readGame(game).sound !== false; } catch { return true; }
  });
  return { effects, adventure: soundOn(), music: musicOn(), volume: musicVolume(), falling: readSoundSettings() };
}

export function GameAudioSettings() {
  const [prefs, setPrefs] = useState(readAudio);
  const [error, setError] = useState(false);
  const enabled = [...prefs.effects, prefs.adventure, prefs.falling.effects].filter(Boolean).length;
  function change(write: () => void, check: (next: ReturnType<typeof readAudio>) => boolean) {
    try {
      write();
      const next = readAudio();
      setPrefs(next);
      setError(!check(next));
    } catch {
      setError(true);
    }
  }
  return (
    <details className="cfg-audio">
      <summary>
        <SpeakerIcon />
        <span className="cfg-nom">
          <strong>So de cada joc</strong>
          <small>Efectes activats en {enabled} de {prefs.effects.length + 2} jocs</small>
        </span>
      </summary>
      <h4>Efectes sonors</h4>
      {games.map((game, i) => (
        <SettingsRow key={game.key} label={game.label}>
          <Switch label={'Efectes del ' + game.label} on={prefs.effects[i]} onChange={sound =>
            change(() => localStorage.setItem(game.key, JSON.stringify({ ...readGame(game), sound })),
              next => next.effects[i] === sound)} />
        </SettingsRow>
      ))}
      <SettingsRow label="RemiCrack Aventura">
        <Switch label="Efectes del RemiCrack Aventura" on={prefs.adventure}
          onChange={on => change(() => setSoundOn(on), next => next.adventure === on)} />
      </SettingsRow>
      <SettingsRow label="Tretigis">
        <Switch label="Efectes del Tretigis" on={prefs.falling.effects}
          onChange={effects => change(() => saveSoundSettings({ ...readSoundSettings(), effects }), next => next.falling.effects === effects)} />
      </SettingsRow>
      <h4>Música independent</h4>
      <SettingsRow label="RemiCrack Aventura">
        <Switch label="Melodies del RemiCrack Aventura" on={prefs.music && prefs.volume > 0}
          onChange={on => change(() => {
            if (on && !prefs.volume) setMusicVolume(60);
            setMusicOn(on);
          }, next => next.music === on)} />
      </SettingsRow>
      <Volume label="Volum del RemiCrack Aventura" value={prefs.volume}
        onChange={v => {
          // No rellegim els historials a cada pas del lliscador.
          setMusicVolume(v);
          setMusicOn(v > 0);
          const volume = musicVolume();
          const music = musicOn();
          setPrefs(prev => ({ ...prev, music, volume }));
          setError(volume !== v || music !== (v > 0));
        }} />
      <SettingsRow label="Tretigis" hint="Fa servir el volum general">
        <Switch label="Melodies del Tretigis" on={prefs.falling.music}
          onChange={music => change(() => saveSoundSettings({ ...readSoundSettings(), music }), next => next.falling.music === music)} />
      </SettingsRow>
      {error && <p role="alert" className="cfg-fila">No s’ha pogut desar el canvi en aquest aparell.</p>}
    </details>
  );
}
