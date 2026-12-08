import { useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { InstallIcon } from '../components/icons';
import { installWay, onInstallChange, promptInstall } from '../pwa/install';

/**
 * El botó «Instal·la» del camí del RemiCrack: només a l'entrada pròpia del
 * joc i quan es pot instal·lar (vegeu `pwa/install.ts`). A Chrome i Android
 * obre el diàleg del navegador; a l'iPhone explica com afegir-lo a la pantalla
 * d'inici des de «Comparteix».
 *
 * La finestra de l'iPhone va directament al `body`: la capçalera del camí no
 * rep tocs (`pointer-events: none`) i el peu li quedaria per sobre.
 */
export function RemiCrackInstal() {
  const way = useSyncExternalStore(
    onInstallChange,
    () => installWay(),
    () => null,
  );
  const [appleOpen, setAppleOpen] = useState(false);
  if (!way) return null;
  return (
    <>
      <button
        type="button"
        className="rc-instal"
        onClick={() => (way === 'prompt' ? void promptInstall() : setAppleOpen(true))}
      >
        <InstallIcon />
        Instal·la l’app
      </button>
      {appleOpen &&
        createPortal(
          <div className="rc-instal-fons" onClick={() => setAppleOpen(false)}>
            <div
              className="rc-instal-finestra"
              role="dialog"
              aria-modal="true"
              aria-labelledby="rc-instal-titol"
              onClick={(event) => event.stopPropagation()}
            >
              <img src="./icona-192.png" alt="" width="72" height="72" />
              <h2 id="rc-instal-titol">RemiCrack a la pantalla d’inici</h2>
              <ol>
                <li>
                  Toca <strong>Comparteix</strong> (el quadrat amb la fletxa cap amunt) a la barra del Safari.
                </li>
                <li>
                  Tria <strong>Afegeix a la pantalla d’inici</strong>.
                </li>
                <li>
                  Toca <strong>Afegeix</strong>: el RemiCrack tindrà la seva icona i s’obrirà directament al joc.
                </li>
              </ol>
              <button type="button" className="rc-boto-gran" onClick={() => setAppleOpen(false)}>
                Entesos
              </button>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
