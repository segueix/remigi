import { useLayoutEffect, useRef } from 'react';
import type { State } from '../remicrack/partida';

const colors: Record<string, string> = {
  red: '#ff6253', blue: '#43baff', black: '#ad9afe', orange: '#ffbd28', die: '#bc91ff',
  gel: '#85eeff', glac: '#8ae8ff', neu: '#f4fcff', ninot: '#e1faff', bassal: '#39caff',
  cadena: '#b5c5df', teranyina: '#e8e4ff', bloc: '#b2bfd2', caixa: '#df9551',
  molsa: '#86da46', fulles: '#ed832a', cor: '#ff5488', tortell: '#ff983e',
};

type Props = Pick<State, 'impacts' | 'grid' | 'cells' | 'clearing' | 'blasts' | 'burstKind' | 'burstAt' | 'burstMs'> & { size: number; speed: number; rows?: number };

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
    const touchBoard = rows === size && window.matchMedia('(any-pointer: coarse)').matches;
    const pixels = Math.min(touchBoard ? 560 : 840, Math.ceil(canvas.clientWidth * Math.min(devicePixelRatio, 1.5)));
    canvas.width = pixels;
    canvas.height = Math.ceil(pixels * rows / size);
    ctx.scale(pixels / size, canvas.height / rows);
    const sparks: Array<{ x: number; y: number; start: number; life: number; angle: number; dx: number; dy: number; reach: number; tint: string; dust: boolean }> = [];
    function spray(x: number, y: number, start: number, material: string, count: number, radius: number) {
      const dust = ['neu', 'ninot', 'sorra', 'boira'].includes(material);
      for (let i = 0; i < count; i++) {
        const angle = i * 2 * Math.PI / count + x * 2.4 + y;
        const tint = material === 'confeti' ? ['#ff5488', '#4adfff', '#ffdb46', '#86efac'][i % 4]!
          : i % 3 === 0 ? '#fffcea' : colors[material] ?? '#ffcf45';
        sparks.push({ x, y, start, angle, dx: Math.cos(angle), dy: Math.sin(angle), tint, dust, life: (335 + i % 4 * 53) * speed,
          reach: radius * (0.65 + 0.35 * Math.sin(i * 7 + y) ** 2) });
      }
    }
    // Repartim el pressupost entre totes les caselles, incloses les últimes.
    const count = clearing.size + impacts.size;
    const perCell = Math.floor(96 / Math.max(1, count));
    const perBlast = Math.floor(24 / Math.max(1, blasts.length));
    for (const [k, delay] of [...clearing, ...impacts]) {
      const [r, c] = k.split(',').map(Number) as [number, number];
      const p = grid[r]?.[c];
      const material = cells[r]?.[c]?.kind === 'teranyina' ? 'teranyina'
        : p?.kind === 'tile' ? p.guard ?? p.color : p?.kind ?? '';
      spray(c + 0.5, r + 0.5, delay + 115 * speed, material, Math.min(perCell, material === 'die' ? 12 : 6), material === 'die' ? 1.65 : 0.94);
    }
    for (const b of blasts) spray(b.pos.col + 0.5, b.pos.row + 0.5, b.delay, b.kind ?? b.color, Math.min(perBlast, 12), 1.9);
    const peak = (burstAt ?? 0) + (burstMs ?? 0) * 0.45;
    if (burstKind) spray(size / 2, size / 2, peak, burstKind, 32, size * 0.63);
    const start = performance.now();
    let frame = 0;
    let last = -Infinity;
    const interval = 1000 / (count > 18 ? 30 : 60);
    const draw = (now: number) => {
      if (now - last < interval - 1) {
        frame = requestAnimationFrame(draw);
        return;
      }
      last = now;
      const ms = now - start;
      ctx.clearRect(0, 0, size, rows);
      let active = false;
      for (const s of sparks) {
        const t = (ms - s.start) / s.life;
        if (t >= 1) continue;
        active = true;
        if (t < 0) continue;
        const distance = s.reach * t * (2 - t);
        ctx.save();
        ctx.translate(s.x + s.dx * distance, s.y + s.dy * distance + t * t * 0.48);
        ctx.rotate(s.angle + t * (s.reach > 2 ? 0 : 4));
        ctx.globalAlpha = 1 - t * t;
        ctx.fillStyle = s.tint;
        ctx.beginPath();
        if (s.dust) ctx.arc(0, 0, 0.075 * (1 - t), 0, Math.PI * 2);
        else {
          ctx.moveTo(-0.13 * s.reach, 0);
          ctx.lineTo(0, -0.055);
          ctx.lineTo(0.09, 0);
          ctx.lineTo(0, 0.04);
        }
        ctx.fill();
        ctx.restore();
      }
      if (active) frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [grid, cells, impacts, clearing, blasts, burstAt, burstKind, burstMs, speed, size, rows]);
  return <canvas ref={ref} aria-hidden="true" className="rc-espurnes" />;
}
