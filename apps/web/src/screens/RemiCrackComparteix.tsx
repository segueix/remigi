import { useState } from 'react';
import { createPortal } from 'react-dom';
import { ShareIcon } from '../components/icons';
import { whatsappUrl } from '../lliga/champion';
import { PUBLIC_REMIGI_URL } from '../state/profileTransfer';

/** L'enllaç que es comparteix: l'entrada pròpia del RemiCrack, sempre a l'adreça pública. */
export const REMICRACK_URL = `${PUBLIC_REMIGI_URL}remicrack/`;
/** El text del repte (el logo i el mateix lema surten a la imatge). */
export const SHARE_TEXT = 'RemiCrack: comença el teu camí! 5 nivells nous cada dia.';
/** La imatge: el logo del RemiCrack i «Comença el teu camí · 5 nivells nous cada dia» (`tools/icones-remicrack.mjs`). */
const IMAGE = `${import.meta.env.BASE_URL}compartir/remicrack-v2.jpg`;

/** La imatge com a fitxer, per compartir-la amb el text (si el navegador ho permet). */
async function imageFile(): Promise<File | null> {
  try {
    const res = await fetch(IMAGE);
    if (!res.ok) return null;
    return new File([await res.blob()], 'remicrack.jpg', { type: 'image/jpeg' });
  } catch {
    return null;
  }
}

/**
 * El botó «Comparteix» del camí (a dalt a la dreta): convida algú a fer el
 * camí del RemiCrack. Al mòbil obre el menú de compartir amb la imatge (el
 * logo i el lema), el text i l'enllaç; on no n'hi ha, una finestra amb la
 * imatge, WhatsApp i «Copia l'enllaç».
 */
export function RemiCrackComparteix() {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const message = `${SHARE_TEXT}\n${REMICRACK_URL}`;

  const share = async () => {
    if (typeof navigator.share === 'function') {
      const file = await imageFile();
      // Amb la imatge, l'enllaç va dins del text: algunes apps descarten `url` quan hi ha fitxers.
      const data: ShareData = file && navigator.canShare?.({ files: [file] }) ? { title: 'RemiCrack', text: message, files: [file] } : { title: 'RemiCrack', text: SHARE_TEXT, url: REMICRACK_URL };
      try {
        await navigator.share(data);
        return;
      } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError') return;
      }
    }
    setCopied(false);
    setOpen(true);
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(message);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  return (
    <>
      <button type="button" className="rc-boto-rodo rc-comparteix" aria-label="Comparteix el RemiCrack" title="Comparteix el RemiCrack" onClick={() => void share()}>
        <ShareIcon />
      </button>
      {open &&
        createPortal(
          <div className="rc-instal-fons" onClick={() => setOpen(false)}>
            <div className="rc-instal-finestra rc-comparteix-finestra" role="dialog" aria-modal="true" aria-labelledby="rc-comparteix-titol" onClick={(event) => event.stopPropagation()}>
              <img src={IMAGE} alt="RemiCrack: comença el teu camí. 5 nivells nous cada dia." width="1200" height="630" />
              <h2 id="rc-comparteix-titol">Repta algú al RemiCrack</h2>
              <p>Comença el teu camí: 5 nivells nous cada dia.</p>
              <div className="rc-comparteix-botons">
                <a className="rc-boto-gran rc-comparteix-whatsapp" href={whatsappUrl(message)} target="_blank" rel="noopener noreferrer">
                  WhatsApp
                </a>
                <button type="button" className="rc-boto-gran rc-comparteix-copia" onClick={() => void copy()}>
                  {copied ? 'Enllaç copiat' : 'Copia l’enllaç'}
                </button>
              </div>
              <button type="button" className="rc-comparteix-tanca" onClick={() => setOpen(false)}>
                Tanca
              </button>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
