import { MusicIcon, SpeakerIcon } from './icons';

interface Props {
  /** La música (la corxera) o els efectes de so (l'altaveu). */
  kind: 'music' | 'effects';
  on: boolean;
  onToggle(): void;
  /** Nom accessible; per defecte «Música» o «Efectes de so». */
  label?: string;
  /** Rètol d'ajuda; per defecte «Apaga …» o «Engega …». */
  title?: string;
  /** Classes de la secció perquè el botó encaixi a la seva capçalera. */
  className?: string;
}

/**
 * El botó de la música o dels efectes, igual a totes les seccions: la
 * mateixa icona dibuixada per l'app (cap emoji, que canvia d'un aparell a
 * l'altre), ratllada quan està apagada, i `aria-pressed` per dir si sona.
 */
export function SoundToggle({ kind, on, onToggle, label, title, className }: Props) {
  const music = kind === 'music';
  const name = label ?? (music ? 'Música' : 'Efectes de so');
  const hint = title ?? (music ? (on ? 'Apaga la música' : 'Engega la música') : on ? 'Apaga els efectes' : 'Engega els efectes');
  return (
    <button
      type="button"
      className={['boto-so', on ? 'encès' : 'apagat', className].filter(Boolean).join(' ')}
      aria-pressed={on}
      aria-label={name}
      title={hint}
      onClick={onToggle}
    >
      {music ? <MusicIcon off={!on} /> : <SpeakerIcon off={!on} />}
    </button>
  );
}
