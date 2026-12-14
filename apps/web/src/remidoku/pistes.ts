/**
 * Els textos de les pistes del Remidoku. Una pista va per passos, perquè el
 * jugador hi pugui arribar sol:
 *
 * 1. **On mirar**: s'assenyala la casella (o la tira que no lliga) i es diu
 *    quin tipus de raonament hi porta, sense dir la fitxa.
 * 2. **Per què**: el raonament sencer, amb la fitxa.
 * 3. **Posa-la**: el joc la posa.
 */
import { COLOR_LABELS } from '@remigi/core';
import { cellPos, isHorizontal, type Hint, type Puzzle, type RTile } from './remidoku';

/** «el 5 blau» */
export function tileName(t: RTile): string {
  return `el ${t.n} ${COLOR_LABELS[t.c]}`;
}

/** «el 5 blau, el 6 blau o el 7 vermell» (o «N fitxes diferents» si n'hi ha massa). */
export function tileList(tiles: readonly RTile[], max = 4): string {
  if (tiles.length === 0) return 'cap';
  if (tiles.length > max) return `${tiles.length} fitxes diferents`;
  const names = tiles.map(tileName);
  return names.length === 1 ? names[0] : `${names.slice(0, -1).join(', ')} o ${names[names.length - 1]}`;
}

const lineName = (p: Puzzle, run: number[]) => (isHorizontal(p, run) ? 'fila' : 'columna');

export interface HintText {
  /** El primer pas: on mirar, sense dir la fitxa. */
  look: string;
  /** El raonament sencer. */
  why: string;
  /** Si el tercer pas pot posar (o treure) la fitxa. */
  canApply: boolean;
}

export function hintText(p: Puzzle, hint: Hint): HintText {
  switch (hint.kind) {
    case 'resolt':
      return { look: 'Ja està resolt!', why: 'Ja està resolt!', canApply: false };
    case 'error': {
      const run = p.runs[hint.run];
      const line = lineName(p, run);
      const look = `Aquesta ${line} no lliga: les fitxes que hi ha no poden fer ni trio ni escala.`;
      return {
        look,
        why: hint.tile ? `${look} Hi sobra ${tileName(hint.tile)}: torna’l al faristol.` : look,
        canApply: hint.cell !== null,
      };
    }
    case 'fora-de-lloc':
      return {
        look: 'La fitxa marcada encaixa aquí, però aquest no és el seu lloc.',
        why: `${cap(tileName(hint.tile))} lliga aquí, però farà falta en una altra jugada. Torna’l al faristol i busca què hi ha d’anar en aquesta casella.`,
        canApply: true,
      };
    case 'deduccio': {
      const name = tileName(hint.tile);
      if (hint.source !== undefined) {
        const { row, col } = cellPos(p, hint.source);
        return {
          look: 'La fitxa que falta aquí ja és al tauler. Revisa les fitxes mòbils.',
          why: `Recupera ${name} de la fila ${row}, columna ${col}. Mou-lo a la casella marcada per completar la jugada.`,
          canApply: true,
        };
      }
      const runs = p.runs.filter((r) => r.includes(hint.cell));
      if (hint.reason.kind === 'cruïlla') {
        const alone = hint.perRun.findIndex((list) => list.length === 1);
        if (alone >= 0) {
          const line = lineName(p, runs[alone]);
          return {
            look: `Mira la casella marcada i la resta de la seva ${line}: només hi encaixa una fitxa.`,
            why: `Amb les fitxes que ja hi ha a la ${line} i les que queden per posar, en aquesta casella només hi pot anar ${name}.`,
            canApply: true,
          };
        }
        const parts = runs.map(
          (run, i) => `en ${isHorizontal(p, run) ? 'horitzontal' : 'vertical'} hi pot anar ${tileList(hint.perRun[i] ?? [])}`,
        );
        return {
          look: 'Mira la casella marcada: creuant la fila i la columna, només hi encaixa una fitxa.',
          why: `${cap(parts.join('; '))}. L’única que encaixa a totes dues és ${name}.`,
          canApply: true,
        };
      }
      if (hint.reason.kind === 'única' && hint.reason.copies === 2)
        return {
          look: 'Queden dues còpies d’una fitxa i només dues caselles on encaixen.',
          why: `Les dues còpies del ${name.slice(3)} han d’ocupar aquests dos llocs. Una va a la casella marcada.`,
          canApply: true,
        };
      if (hint.reason.kind === 'única')
        return {
          look: 'Hi ha una fitxa que només encaixa en un lloc del tauler.',
          why: `${cap(name)} només encaixa a la casella marcada.`,
          canApply: true,
        };
      return {
        look: 'Aquesta costa més: mira la casella marcada i les tires que s’hi creuen.',
        why: `Descartant les fitxes que no poden anar a les caselles veïnes, aquí només hi queda ${name}.`,
        canApply: true,
      };
    }
  }
}

function cap(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}
