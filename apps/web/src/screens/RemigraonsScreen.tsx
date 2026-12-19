import { useLayoutEffect, useRef } from 'react';
import { mountGame } from '../remigraons/game';
import markup from '../remigraons/board.html?raw';
import styles from '../remigraons/board.css?inline';

// El joc té icones, controls i estils propis que no han d'afectar la resta de la web.
export function RemigraonsScreen({ onHome }: { onHome(): void }) {
  const host = useRef<HTMLDivElement>(null);
  const home = useRef(onHome);
  home.current = onHome;
  useLayoutEffect(() => {
    const node = host.current!;
    const root = node.shadowRoot ?? node.attachShadow({ mode: 'open' });
    root.innerHTML = '<style>' + styles + '</style>' + markup;
    const unmount = mountGame(root, () => home.current());
    return () => {
      unmount();
      root.replaceChildren();
    };
  }, []);
  return <div ref={host} className="remigraons" data-no-app-swipe />;
}
