import { useEffect, useRef, useState, type RefObject } from 'react';
import { chapterMap } from '../remicrack/cami';
import type { RemiColor } from '../remicrack/desat';
import { mosaicOrder, TOTAL_PIXELS } from '../remicrack/selfies';
import { REMI_INFO, RemiFitxa } from './RemiCrackAvatar';

const pictures = import.meta.glob<string>('../remicrack/selfies/*.webp', { eager: true, import: 'default' });

/** La màscara es calcula només sobre la zona del personatge. El blanc, els ulls,
 * el paisatge i la roba conserven la llum i el color de la il·lustració. */
function tint(ctx: CanvasRenderingContext2D, color: RemiColor) {
  if (color === 'lila') return;
  const frame = ctx.getImageData(0, 0, Math.ceil(ctx.canvas.width * .51), ctx.canvas.height);
  const bytes = frame.data;
  const rgb = REMI_INFO[color].face.slice(1).match(/../g)!.map(x => parseInt(x, 16));
  for (let i = 0; i < bytes.length; i += 4) {
    const r = bytes[i], g = bytes[i + 1], b = bytes[i + 2];
    const peak = Math.max(r, b), delta = peak - g;
    if (delta < 6 || r <= g || b <= g) continue;
    const hue = (b - r) / delta;
    const weight = Math.min(1, (hue + .32) * 6, (.89 - hue) * 6, delta / 24);
    if (weight <= 0) continue;
    for (let k = 0; k < 3; k++) {
      const shade = g * (color === 'negre' ? .74 : 1) + delta * rgb[k] / 220;
      bytes[i + k] += weight * (shade - bytes[i + k]);
    }
  }
  ctx.putImageData(frame, 0, 0);
}

function fallback(chapter: number, avatar: SVGSVGElement) {
  const m = chapterMap(chapter, false);
  const ground = '<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="512" viewBox="0 0 1024 512">' +
    '<svg width="1024" height="512" viewBox="210 ' + ((m.top + m.bottom) / 2 - 145) + ' 580 290">' + m.ground +
    '</svg><g transform="translate(-60,-32) rotate(9 270 270) scale(5.5)">' + avatar.innerHTML + '</g></svg>';
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(ground);
}

export interface Picture {
  chapter: number;
  pixels: number;
  color: RemiColor;
  gain?: number;
}

export function Selfie({ chapter, pixels, color, gain = 0, full, onReady }: Picture & {
  full?: RefObject<HTMLCanvasElement | null>; onReady?: () => void;
}) {
  const local = useRef<HTMLCanvasElement>(null);
  const picture = full ?? local;
  const mask = useRef<HTMLCanvasElement>(null);
  const container = useRef<HTMLSpanElement>(null);
  const [visible, setVisible] = useState(!!full || !!gain || typeof IntersectionObserver === 'undefined');
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    if (visible || !container.current) return;
    const io = new IntersectionObserver(entries => {
      if (entries.some(e => e.isIntersecting)) setVisible(true);
    }, { rootMargin: '100px' });
    io.observe(container.current);
    return () => io.disconnect();
  }, [visible]);

  const ready = useRef(onReady);
  ready.current = onReady;
  const hasPixels = pixels > 0;
  useEffect(() => {
    const canvas = picture.current;
    if (!canvas || !visible || !hasPixels) return;
    const img = new Image();
    const src = pictures['../remicrack/selfies/' + chapter + '.webp'];
    let original = !!src;
    const useMap = () => {
      original = false;
      img.onerror = null;
      img.src = fallback(chapter, container.current!.querySelector('svg')!);
    };
    setLoaded(false);
    img.onload = () => {
      canvas.width = full ? img.naturalWidth : 320;
      canvas.height = Math.round(canvas.width * img.naturalHeight / img.naturalWidth);
      const ctx = canvas.getContext('2d')!;
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      if (original) tint(ctx, color);
      setLoaded(true);
      ready.current?.();
    };
    if (src) {
      img.onerror = useMap;
      img.src = src;
    } else useMap();
    return () => { img.onload = img.onerror = null; };
  }, [visible, chapter, hasPixels, color, full, picture]);

  useEffect(() => {
    const ctx = mask.current?.getContext('2d');
    if (!ctx || !visible) return;
    const order = mosaicOrder(chapter);
    for (let n = 0; n < order.length; n++) {
      ctx.fillStyle = ['#46379b', '#6457c7', '#403688', '#5546af', '#554bb9'][(n * 7 + order[n]) % 5];
      ctx.fillRect(n % 30, Math.floor(n / 30), 1, 1);
    }
    const show = (n: number) => ctx.clearRect(order[n] % 30, Math.floor(order[n] / 30), 1, 1);
    const animate = gain && !document.documentElement.hasAttribute('data-rc-lleuger') && !matchMedia('(prefers-reduced-motion: reduce)').matches;
    let n = 0;
    while (n < pixels - (animate ? gain : 0)) show(n++);
    if (!animate || !loaded) return;
    const start = performance.now();
    let frame = 0;
    const step = (now: number) => {
      const to = Math.min(pixels, pixels - gain + Math.floor(gain * (now - start) / 850));
      while (n < to) show(n++);
      if (n < pixels) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [chapter, pixels, gain, visible, loaded]);

  return <span ref={container} className="rc-postal-paisatge" aria-hidden="true">
    <canvas ref={picture} className="rc-selfie-art" data-color={color} data-ready={loaded} />
    <span hidden><RemiFitxa color={color} /></span>
    {(pixels < TOTAL_PIXELS || gain > 0) && <canvas ref={mask} width="30" height="20" className="rc-selfie-mosaic" />}
  </span>;
}

export function PixelPrize(props: Picture) {
  const done = props.pixels === TOTAL_PIXELS;
  return <div className={'rc-pixels' + (done ? ' rc-pixels-done' : '')} role="status">
    <Selfie {...props} />
    <span><b>+{props.gain} píxels</b><br />{done ? 'Selfie completa!' : props.pixels + ' / 600 · ' + Math.floor(props.pixels / 6) + ' %'}</span>
    <span className="rc-particles" aria-hidden="true">{Array.from({ length: 8 }, (_, i) =>
      <i key={i} style={{ top: (i * 13) + '%', animationDelay: (i * 45) + 'ms' }} />)}</span>
  </div>;
}
