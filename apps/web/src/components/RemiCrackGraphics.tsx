import { useState } from 'react';
import { graphicsMode, setGraphicsMode, useLight, type GraphicsMode } from '../remicrack/rendiment';

/** La mateixa preferència per aparell a Configuració i a l'ajuda del nivell. */
export function RemiCrackGraphics({ label }: { label: string }) {
  const [mode, setMode] = useState(graphicsMode);
  const light = useLight();
  return (
    <select
      aria-label={label}
      value={mode}
      onChange={(event) => {
        const next = event.target.value as GraphicsMode;
        setGraphicsMode(next);
        setMode(next);
      }}
    >
      <option value="auto">Automàtics{mode === 'auto' && (light ? ' (lleugers)' : ' (complets)')}</option>
      <option value="lleuger">Lleugers</option>
      <option value="complet">Complets</option>
    </select>
  );
}
