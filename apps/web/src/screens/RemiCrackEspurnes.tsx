import { useLayoutEffect, useRef } from 'react';
import { espurnesDelPas, posicio, type Espurna } from '../remicrack/espurnes';
import type { State } from '../remicrack/partida';

type Props = Pick<State, 'impacts' | 'grid' | 'cells' | 'clearing' | 'blasts' | 'burstKind' | 'burstAt' | 'burstMs'> & { size: number; speed: number; rows?: number };

/** Un tros de fitxa: el cantell fosc, la cara i la llum de dalt. Es tomba mentre cau (`gir` l'aixafa). */
function tros(ctx: CanvasRenderingContext2D, s: Espurna, t: number) {
  const m = s.size * (1 - 0.35 * t);
  const gir = 0.35 + 0.65 * Math.abs(Math.cos(t * s.spin * 4 + s.angle));
  const [w, h] = [m, m * 0.8 * gir];
  ctx.rotate(s.angle + s.spin * t * 3);
  ctx.fillStyle = s.shade;
  ctx.fillRect(-w, -h + 0.035, w * 2, h * 2);
  ctx.fillStyle = s.tint;
  ctx.fillRect(-w, -h, w * 2, h * 2);
  ctx.fillStyle = 'rgba(255,255,255,.55)';
  ctx.fillRect(-w, -h, w * 2, h * 0.45);
}

/** Un punt de llum amb la seva estela: una de fina i blanca damunt d'una d'ampla i de color. */
function espurna(ctx: CanvasRenderingContext2D, s: Espurna, t: number) {
  const [x, y] = posicio(s, t);
  const [px, py] = posicio(s, Math.max(0, t - 0.2 * (1 - t)));
  ctx.beginPath();
  ctx.moveTo(px, py);
  ctx.lineTo(x, y);
  ctx.strokeStyle = s.tint;
  ctx.lineWidth = s.size * 2.6 * (1 - t);
  ctx.stroke();
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = s.size * (1 - t);
  ctx.stroke();
}

// Una sola capa per pas. Les coordenades són caselles i el temps és absolut:
// encara que el navegador perdi fotogrames, el raig i els fragments avancen junts.
export function Espurnes({ grid, cells, impacts, clearing, blasts, burstKind, burstAt, burstMs, speed, size, rows = size }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    // En tauletes d'alta densitat limitem només la capa de partícules.
    // La graella i les xifres es mantenen a la resolució de la pantalla.
    const compact = rows === size && window.matchMedia('(any-pointer: coarse), (max-width: 1024px), (max-height: 900px) and (max-width: 1200px)').matches;
    const pixels = Math.min(compact ? 560 : 840, Math.ceil(canvas.clientWidth * Math.min(devicePixelRatio, 1.5)));
    canvas.width = pixels;
    canvas.height = Math.ceil(pixels * rows / size);
    const [sx, sy] = [pixels / size, canvas.height / rows];
    ctx.lineCap = 'round';
    const all = espurnesDelPas({ grid, cells, impacts, clearing, blasts, burstKind, burstAt, burstMs, speed, size });
    // Primer el que és matèria; a sobre, el que és llum (que se suma).
    const materia = all.filter((s) => s.kind === 'tros' || s.kind === 'pols');
    const llum = all.filter((s) => s.kind === 'espurna' || s.kind === 'anell');
    const start = performance.now();
    let frame = 0;
    let last = -Infinity;
    const interval = 1000 / (clearing.size + impacts.size > (compact ? 10 : 18) ? 30 : 60);
    const draw = (now: number) => {
      if (now - last < interval - 1) {
        frame = requestAnimationFrame(draw);
        return;
      }
      last = now;
      const ms = now - start;
      ctx.setTransform(sx, 0, 0, sy, 0, 0);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
      ctx.clearRect(0, 0, size, rows);
      let active = false;
      for (const s of materia) {
        const t = (ms - s.start) / s.life;
        if (t >= 1) continue;
        active = true;
        if (t < 0) continue;
        const [x, y] = posicio(s, t);
        ctx.setTransform(sx, 0, 0, sy, x * sx, y * sy);
        ctx.globalAlpha = 1 - t * t * t;
        if (s.kind === 'tros') tros(ctx, s, t);
        else {
          ctx.fillStyle = s.tint;
          ctx.beginPath();
          ctx.arc(0, 0, s.size * (1 - t), 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.setTransform(sx, 0, 0, sy, 0, 0);
      ctx.globalCompositeOperation = 'lighter';
      for (const s of llum) {
        const t = (ms - s.start) / s.life;
        if (t >= 1) continue;
        active = true;
        if (t < 0) continue;
        if (s.kind === 'espurna') {
          ctx.globalAlpha = 1 - t * t;
          espurna(ctx, s, t);
        } else {
          // L'ona de xoc: s'obre de pressa i s'aprima fins que desapareix.
          const e = 1 - (1 - t) ** 3;
          ctx.globalAlpha = 0.75 * (1 - t);
          ctx.strokeStyle = s.tint;
          ctx.lineWidth = 0.16 * (1 - t) + 0.01;
          ctx.beginPath();
          ctx.arc(s.x, s.y, 0.2 + (s.reach - 0.2) * e, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
      if (active) frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [grid, cells, impacts, clearing, blasts, burstAt, burstKind, burstMs, speed, size, rows]);
  return <canvas ref={ref} aria-hidden="true" className="rc-espurnes" />;
}
