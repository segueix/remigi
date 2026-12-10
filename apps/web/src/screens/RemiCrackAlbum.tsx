import { useEffect, useRef, useState } from 'react';
import { chapterMap, landOf } from '../remicrack/cami';
import { CHAPTER_LENGTH } from '../remicrack/nivells';

/** Quantes postals té el jugador: una per capítol acabat (`current` és el nivell que toca). */
export const postcardsOf = (current: number) => Math.max(0, Math.floor((current - 1) / CHAPTER_LENGTH));

/** Una postal: el paisatge del capítol, fet a mà; es dibuixa quan es veu (n'hi pot haver moltes). */
function Paisatge({ chapter, big = false }: { chapter: number; big?: boolean }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [shown, setShown] = useState(big || typeof IntersectionObserver === 'undefined');
  useEffect(() => {
    if (shown || !ref.current) return;
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        setShown(true);
        io.disconnect();
      }
    }, { rootMargin: '200px' });
    io.observe(ref.current);
    return () => io.disconnect();
  }, [shown]);
  const m = shown ? chapterMap(chapter, false) : null;
  return (
    <span ref={ref} className="rc-postal-paisatge" aria-hidden="true">
      {m && (
        <svg viewBox={`0 ${m.top} 1000 ${m.bottom - m.top}`} preserveAspectRatio="xMidYMid slice" dangerouslySetInnerHTML={{ __html: m.ground }} />
      )}
    </span>
  );
}

/** Les estrelles guanyades als quinze nivells d'un capítol. */
function chapterStars(chapter: number, stars: Record<number, number>): number {
  let sum = 0;
  for (let l = (chapter - 1) * CHAPTER_LENGTH + 1; l <= chapter * CHAPTER_LENGTH; l++) sum += stars[l] ?? 0;
  return sum;
}

interface Props {
  /** El nivell que toca (els capítols d'abans són acabats). */
  current: number;
  stars: Record<number, number>;
  /** La postal que s'obre de seguida (la nova, en acabar un capítol). */
  open?: number | null;
  onClose(): void;
}

/**
 * L'àlbum de postals: una per cada capítol acabat, amb el paisatge del
 * capítol (l'escena feta a mà), el títol, la frase de la història i les
 * estrelles que s'hi han guanyat. La més nova, primer; al final, la del
 * capítol d'ara, encara per guanyar.
 */
export function RemiCrackAlbum({ current, stars, open = null, onClose }: Props) {
  const count = postcardsOf(current);
  const [shown, setShown] = useState<number | null>(open);
  const chapters = Array.from({ length: count }, (_, i) => count - i);
  const next = count + 1;
  const doneInNext = Math.max(0, current - 1 - count * CHAPTER_LENGTH);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') (shown ? setShown(null) : onClose());
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [shown, onClose]);
  const land = shown ? landOf(shown) : null;
  return (
    <div className="remicrack-capa rc-capa-album" role="dialog" aria-label="Àlbum de postals" onClick={onClose}>
      <div className="rc-album" onClick={(e) => e.stopPropagation()}>
        {shown && land ? (
          <div className="rc-postal-gran">
            <Paisatge chapter={shown} big />
            <div className="rc-postal-text">
              <small>Capítol {shown}</small>
              <h3>{land.name}</h3>
              {land.tale && <p>{land.tale}</p>}
              <span className="rc-postal-estrelles" aria-label={`${chapterStars(shown, stars)} de ${CHAPTER_LENGTH * 3} estrelles`}>
                ★ {chapterStars(shown, stars)} / {CHAPTER_LENGTH * 3}
              </span>
            </div>
            <div className="rc-album-botons">
              <button type="button" className="rc-boto-gran rc-boto-blanc" onClick={() => setShown(null)}>
                Totes les postals
              </button>
              <button type="button" className="rc-boto-gran" onClick={onClose}>
                Tanca
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="rc-album-cap">
              <h3>Àlbum de postals</h3>
              <span>{count === 1 ? '1 postal' : `${count} postals`}</span>
              <button type="button" className="rc-album-tanca" aria-label="Tanca" onClick={onClose}>
                ×
              </button>
            </div>
            <p className="rc-album-diu">Cada capítol acabat et dona la postal del seu paisatge.</p>
            <ul className="rc-album-graella">
              <li className="rc-postal rc-postal-pendent">
                <span className="rc-postal-paisatge rc-postal-buida" aria-hidden="true">
                  <b>{doneInNext}/{CHAPTER_LENGTH}</b>
                </span>
                <span className="rc-postal-peu">
                  <small>Capítol {next}</small>
                  <strong>Acaba’l i tindràs la postal</strong>
                </span>
              </li>
              {chapters.map((c) => {
                const name = landOf(c).name;
                return (
                  <li key={c} className="rc-postal">
                    <button type="button" aria-label={`Postal del capítol ${c}: ${name}`} onClick={() => setShown(c)}>
                      <Paisatge chapter={c} />
                      <span className="rc-postal-peu">
                        <small>Capítol {c} · ★ {chapterStars(c, stars)}</small>
                        <strong>{name}</strong>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </div>
    </div>
  );
}
