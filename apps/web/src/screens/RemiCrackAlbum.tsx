import { useEffect, useRef, useState } from 'react';
import { landOf } from '../remicrack/cami';
import { CHAPTER_LENGTH } from '../remicrack/capitols';
import { chestOf, type Chest } from '../remicrack/cofres';
import type { RemiColor } from '../remicrack/desat';
import { finishedChapters, fragments, TOTAL_PIXELS, type Album } from '../remicrack/selfies';
import { Selfie } from './RemiCrackSelfie';

interface Props {
  current: number;
  stars: Record<number, number>;
  book: Album;
  opened: ReadonlySet<number>;
  color: RemiColor;
  open?: number | null;
  onChest?(chest: Chest): void;
  onClose(): void;
}

function frame(stars: number) {
  return stars === 45 ? 'diamant' : stars >= 35 ? 'or' : stars >= 25 ? 'plata' : 'bronze';
}

export function RemiCrackAlbum({ current, stars, book, opened, color, open = null, onChest, onClose }: Props) {
  const next = finishedChapters(current) + 1;
  const [shown, setShown] = useState<number | null>(open);
  const [back, setBack] = useState(false);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState(false);
  const picture = useRef<HTMLCanvasElement>(null);
  const panel = useRef<HTMLDialogElement>(null);
  const chapters = Array.from({ length: next }, (_, i) => next - i);
  const count = chapters.filter(c => book[c]).length;
  function show(c: number | null) {
    setBack(false);
    setReady(false);
    setError(false);
    setShown(c);
    panel.current?.scrollTo(0, 0);
  }
  useEffect(() => {
    const d = panel.current!;
    d.showModal();
    return () => d.close();
  }, []);
  const details = (c: number) => {
    const land = landOf(c);
    const progress = fragments(c, current, opened, book);
    const stamp = book[c];
    let sum = 0;
    for (let i = (c - 1) * CHAPTER_LENGTH + 1; i <= c * CHAPTER_LENGTH; i++) sum += stars[i] ?? 0;
    return { ...progress, land, stamp, sum, photo: { chapter: c, pixels: progress.pixels, color: stamp?.color ?? color } };
  };
  const page = shown ? details(shown) : null;

  function exportSelfie(share: boolean) {
    if (!picture.current || !shown || !page?.stamp) return;
    const name = 'RemiCrack-' + shown + '.jpg';
    const canvas = document.createElement('canvas');
    canvas.width = picture.current.width;
    canvas.height = picture.current.height + 52;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#fff8ed';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(picture.current, 0, 0);
    ctx.fillStyle = '#37216b';
    ctx.font = 'bold 22px system-ui';
    ctx.fillText('RemiCrack   ·   ' + shown + '   /   ' + page.land.name, 20, canvas.height - 18);
    canvas.toBlob(async blob => {
      if (!blob) return setError(true);
      const file = new File([blob], name, { type: blob.type });
      if (share && navigator.canShare?.({ files: [file] })) {
        try { await navigator.share({ files: [file], title: page.land.name }); }
        catch (e) { if ((e as Error).name !== 'AbortError') setError(true); }
      } else {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = name;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 30000);
      }
    }, 'image/jpeg', .94);
  }

  return <dialog ref={panel} className="rc-album" aria-label="Àlbum de postals"
    onCancel={e => { e.preventDefault(); shown ? show(null) : onClose(); }}
    onClick={e => { if (e.target === e.currentTarget && !panel.current?.matches(':hover')) onClose(); }}>
    {page && shown ? <div className="rc-postal-gran">
      <div className="rc-postal-text">
        <small>Capítol {shown}{page.stamp?.day && ' · ' + page.stamp.day.split('-').reverse().join('/')}</small>
        <h3>{page.land.name}</h3>
      </div>
      <button type="button" className="rc-gira" data-frame={page.stamp ? frame(page.sum) : undefined}
        aria-pressed={back} aria-label={back ? 'Torna a la imatge' : 'Gira la postal'} onClick={() => setBack(!back)}>
        <span className="rc-gira-paper">
          <Selfie {...page.photo} full={picture} onReady={() => setReady(true)} />
          <span className="rc-revers" aria-hidden={!back}>
            <strong>Capítol {shown} · {page.land.name}</strong>
            <span>{page.land.tale || page.land.name}</span>
            <i>Remi</i>
          </span>
        </span>
        <span className="rc-gira-icon" aria-hidden="true">
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M3 9a9 9 0 0 1 15-3l3 3m0-5v5h-5M21 15a9 9 0 0 1-15 3l-3-3m0 5v-5h5"/>
          </svg>
        </span>
      </button>
      <div className="rc-postal-text">
        <span className="rc-postal-estrelles">★ {page.sum} / 45{page.stamp && ' · ' + frame(page.sum)}</span>
        {page.pixels < TOTAL_PIXELS && <span>{page.pixels} / 600 píxels · {page.levels}/15 nivells</span>}
        <small>{back ? 'Toca per tornar a la selfie' : 'Toca la postal per llegir el revers'}</small>
      </div>
      {page.stamp ? <div className="rc-album-botons">
        <button type="button" disabled={!ready} onClick={() => exportSelfie(false)}>Descarrega</button>
        {typeof navigator.share === 'function' && <button type="button" disabled={!ready} onClick={() => exportSelfie(true)}>Comparteix</button>}
        {error && <span role="alert">No s’ha pogut compartir. Prova de descarregar la selfie.</span>}
      </div> : <div className="rc-album-botons">
        {page.missing.map(chestOf).filter(ch => current > ch.after && onChest).map(ch =>
          <button type="button" key={ch.block} onClick={() => { onClose(); onChest?.(ch); }}>Obre el cofre del nivell {ch.after} · +50</button>)}
      </div>}
      <div className="rc-album-botons">
        <button type="button" onClick={() => show(null)}>Totes les postals</button>
        <button type="button" onClick={onClose}>Tanca</button>
      </div>
    </div> : <>
      <div className="rc-album-cap">
        <h3>Les selfies del Remi</h3>
        <span>{count === 1 ? '1 postal' : count + ' postals'}</span>
        <button type="button" className="rc-album-tanca" aria-label="Tanca" onClick={onClose}>×</button>
      </div>
      <p className="rc-album-diu">Cada nivell nou et dona 30 píxels i cada cofre, 50. Toca una postal per girar-la.</p>
      <ul className="rc-album-graella">
        {chapters.map(c => {
          const { land, stamp, sum, photo, levels, pixels } = details(c);
          return <li key={c} className="rc-postal">
            <button type="button" data-frame={stamp ? frame(sum) : undefined}
              aria-label={(stamp ? 'Postal del capítol ' : 'Selfie en curs del capítol ') + c + ': ' + land.name} onClick={() => show(c)}>
              <Selfie {...photo} />
              <span className="rc-postal-peu">
                <small>Capítol {c} · {stamp ? '★ ' + sum : levels + '/15'}</small>
                <strong>{land.name}</strong>
                {!stamp && <small>{pixels} / 600 píxels</small>}
              </span>
            </button>
          </li>;
        })}
      </ul>
    </>}
  </dialog>;
}
