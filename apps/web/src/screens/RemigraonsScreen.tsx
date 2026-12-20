import { useLayoutEffect, useRef } from 'react';
import { mountGame } from '../remigraons/game';
import stairs from '../remigraons/levels';
import slides from '../togans/levels';
import slideStyles from '../togans/board.css?inline';
import markup from '../remigraons/board.html?raw';
import styles from '../remigraons/board.css?inline';

// El joc té icones, controls i estils propis que no han d'afectar la resta de la web.
export function RemigraonsScreen({ onHome, mode = 'remigraons' }: { onHome(): void; mode?: 'remigraons' | 'togans' }) {
  const host = useRef<HTMLDivElement>(null);
  const home = useRef(onHome);
  home.current = onHome;
  useLayoutEffect(() => {
    const node = host.current!;
    const root = node.shadowRoot ?? node.attachShadow({ mode: 'open' });
    const descending = mode === 'togans';
    root.innerHTML = '<style>' + styles + (descending ? slideStyles : '') + '</style>' + markup;
    const unmount = mountGame(root, () => home.current(), mode, descending ? slides : stairs);
    return () => {
      unmount();
      root.replaceChildren();
    };
  }, [mode]);
  return <div ref={host} className={mode} data-no-app-swipe />;
}
