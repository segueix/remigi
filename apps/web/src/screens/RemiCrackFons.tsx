import { createElement, memo, useMemo } from 'react';
import { sceneFor } from '../remicrack/fons';

/**
 * El fons d'un nivell de RemiCrack (`remicrack/fons.ts`): el cel en degradat i
 * l'escena en un SVG ancorat a baix, amb les capes llunyanes més difuminades.
 * Canvia de tema cada 10 nivells i d'escena a cada nivell; en canviar, es fon.
 */
export const RemiCrackFons = memo(function RemiCrackFons({ level, light = false }: { level: number; light?: boolean }) {
  const scene = useMemo(() => sceneFor(level), [level]);
  // Mode lleuger (mòbils de gama baixa): sense desenfocar les capes llunyanes, que és el que més costa de pintar.
  const blurs = light ? [] : [...new Set(scene.layers.map((l) => l.blur).filter((b) => b > 0))];
  const [a, b, c, d] = scene.sky;
  return (
    <div
      key={level}
      className="rc-paisatge"
      aria-hidden="true"
      data-tema={scene.theme}
      data-moment={scene.moment}
      style={{ background: `linear-gradient(180deg, ${a} 0%, ${b} 38%, ${c} 64%, ${d} 100%)` }}
    >
      <svg className="rc-escena" viewBox="0 0 200 200" preserveAspectRatio="xMidYMax slice">
        <defs>
          {blurs.map((v) => (
            <filter key={v} id={`rc-blur-${Math.round(v * 10)}`} x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation={v} />
            </filter>
          ))}
          <clipPath id="rc-cims">
            <rect x="-10" y="0" width="220" height="126" />
          </clipPath>
        </defs>
        {scene.layers.map((layer, i) => (
          <g key={i} opacity={layer.opacity} filter={layer.blur > 0 && !light ? `url(#rc-blur-${Math.round(layer.blur * 10)})` : undefined}>
            {layer.shapes.map((s, j) => createElement(s.tag, { key: j, ...s.attrs }))}
          </g>
        ))}
      </svg>
    </div>
  );
});
