import type { CSSProperties, ReactNode } from 'react';
import type { CircuitId } from './store';
import './decor.css';

// Els buits del circuit s’omplen amb peces de cada joc. Cada escena fa quatre
// caselles d’ample per una d’alt, i les mides van en caselles.

interface TileProps {
  n: ReactNode;
  color: number;
  x: number;
  y?: number;
  size?: number;
  turn?: number;
  /** Com es veu la fitxa: `dim` és tapada, `under` és a sota d’una pila, `lit` brilla, `flat` és ampla i `back` és del revés. */
  look?: 'dim' | 'under' | 'lit' | 'back' | 'crown' | 'ok' | 'near' | 'no' | 'flat' | 'flat lit';
}
const at = (x: number, y = .5, size = .54, turn = 0) =>
  ({ '--dx': x, '--dy': y, '--size': size, '--turn': turn + 'deg' } as CSSProperties);

function Tile({ n, color, x, y, size, turn, look }: TileProps) {
  return <b className="dc-tile" data-color={color % 4} data-look={look} style={at(x, y, size, turn)}>{n}</b>;
}
function Shape({ kind, x, y, size, turn, children }: { kind: string; x: number; y?: number; size?: number; turn?: number; children?: ReactNode }) {
  return <i className={'dc-' + kind} style={at(x, y, size, turn)}>{children}</i>;
}
function Drawing({ children, className }: { children: ReactNode; className: string }) {
  return <svg className={'dc-drawing ' + className} viewBox="0 0 400 100">{children}</svg>;
}

interface Turn {
  /** El número de volta. Fa que cap escena no sigui igual que la d’abans. */
  lap: number;
  /** Capgira l’escena a les voltes que van cap a l’esquerra. */
  side(x: number): number;
  /** Un número triat per la volta, sempre el mateix. */
  pick(count: number, salt?: number): number;
}

const scenes: Record<CircuitId, (turn: Turn) => ReactNode> = {
  // Una tira de paper a mig plegar: la fitxa de la punta cau damunt de la que hi lliga.
  remiplec({ lap, side, pick }) {
    const color = pick(4), number = 1 + pick(8, 1), group = lap % 2 === 0;
    return <>
      <Drawing className={'dc-paper' + (side(0) ? ' dc-flip' : '')}>
        <path className="dc-sheet" d="M26 34h234v62H26z" /><path className="dc-back" d="M260 34l108-16v62l-108 16z" />
        <path className="dc-cell" d="M104 34v62m78-62v62" /><path className="dc-crease" d="M260 28v74" />
        <path className="dc-toss" d="M322 14Q270-14 218 20m4-16-6 17 18 4" />
      </Drawing>
      <Tile n={1 + pick(9, 3)} color={color + 2} x={side(.65)} y={.65} size={.44} />
      <Tile n={number} color={color} x={side(2.21)} y={.65} size={.44} look="lit" />
      <Tile n={group ? number : number + 1} color={group ? color + 1 : color} x={side(3.12)} y={.57} size={.44} turn={side(0) ? 7 : -7} />
    </>;
  },
  // Quatre solcs. La fitxa de dalt del primer cau al solc on n’hi ha dues que l’esperen.
  // No es capgira mai, perquè sempre se sembra cap a la dreta.
  remihort({ lap, pick }) {
    const color = pick(4), number = 1 + pick(7, 1), group = lap % 4 < 2, goal = 2 + lap % 2;
    const trio = [0, 1, 2].map(i => ({ n: group ? number : number + i, color: group ? color + i : color }));
    const middle = (bed: number) => .71 + bed * .86, land = 71 + goal * 86;
    return <>
      <Drawing className="dc-field">
        {[0, 1, 2, 3].map(i => <g key={i}><rect className="dc-bed" x={36 + i * 86} y="22" width="70" height="74" rx="9" />
          <path className="dc-furrow" d={`M${44 + i * 86} 42h54m-54 16h54m-54 16h54`} /></g>)}
        <path className="dc-toss" d={`M80 20Q${(80 + land) / 2}-12 ${land - 14} 14m-14-10 15 10-11 13`} />
        <path className="dc-sprout" d={`M${71 + (5 - goal) * 86} 92V72m0 6q-13 1-15-13 14-1 15 13m0-4q12-1 15-14-14 0-15 14`} />
      </Drawing>
      <Tile n={1 + pick(8, 3)} color={color + 3} x={middle(0)} y={.76} size={.36} />
      <Tile {...trio[2]} x={middle(0)} y={.37} size={.38} look="lit" />
      <Tile {...trio[0]} x={middle(goal)} y={.76} size={.36} />
      <Tile {...trio[1]} x={middle(goal)} y={.38} size={.36} />
      <Tile n={1 + pick(8, 5)} color={color + 1} x={middle(1)} y={.76} size={.36} />
    </>;
  },
  // Un vaixell amb dues fitxes va cap a la que li falta, que l’espera al moll.
  remimoll({ lap, side, pick }) {
    const color = pick(4), number = 1 + pick(7, 1), group = lap % 2 === 1;
    const spots = [[.95, .3], [1.38, .3], [3.18, .47]];
    return <>
      <Drawing className={'dc-boat dc-boat-' + (3 + lap % 2) + (side(0) ? ' dc-flip' : '')}>
        <path className="dc-hull" d="M56 53h132q-4 25-20 35H76Q60 78 56 53z" /><path className="dc-line" d="M60 62h124" />
        <circle cx="102" cy="74" r="4" /><circle cx="122" cy="74" r="4" /><circle cx="142" cy="74" r="4" />
        <path className="dc-swell" d="M14 91q10-8 20 0t20 0 20 0 20 0 20 0 20 0 20 0 20 0 20 0 20 0 20 0" />
        <path className="dc-pier" d="M272 74h120v11H272z" /><path className="dc-post" d="M288 86v12M330 86v12M372 86v12" />
        <path className="dc-rope" d="M186 56q46 26 88 18" />
      </Drawing>
      {spots.map(([x, y], i) => <Tile key={x} n={group ? number : number + i} color={group ? color + i : color} look={i === 2 ? 'lit' : undefined}
        x={side(x)} y={y} size={i === 2 ? .5 : .41} />)}
      <Tile n={1 + pick(8, 3)} color={color + 2} x={side(3.7)} y={.54} size={.36} turn={side(0) ? -8 : 8} />
    </>;
  },
  // L’eruga, amb dues fitxes al cos, va cap a la que li falta. Al costat hi ha un bolet.
  remieruga({ lap, side, pick }) {
    const color = pick(4), number = 1 + pick(7, 1), group = lap % 2 === 0;
    const spots = [[.5, .66], [1.03, .74], [2.45, .34]];
    return <>
      {spots.slice(0, 2).map(([x, y]) => <Shape key={x} kind="ringlet" x={side(x)} y={y} size={.6} />)}
      {spots.map(([x, y], i) => <Tile key={x} n={group ? number : number + i} color={group ? color + i : color} look={i === 2 ? 'lit' : undefined}
        x={side(x)} y={y} size={i === 2 ? .52 : .4} />)}
      <Drawing className={'dc-grub' + (side(0) ? ' dc-flip' : '')}>
        <path d="M150 38q-3-16-14-17M170 36q3-16 14-18" />
        <circle cx="160" cy="62" r="29" /><circle className="dc-eye" cx="155" cy="56" r="8" /><circle className="dc-eye" cx="175" cy="54" r="8" />
        <path className="dc-stalk" d="M334 62h24l3 28q-15 6-30 0z" /><path className="dc-cap" d="M306 64q4-42 40-42t40 42q-40 12-80 0z" />
      </Drawing>
    </>;
  },
  // La pala fa saltar la fitxa de dalt, i al plat n’hi ha tres que ja han sortit.
  remitruita({ lap, side, pick }) {
    const color = pick(4), number = 1 + pick(7, 1), group = lap % 2 === 1;
    return <>
      <Drawing className={'dc-pan' + (side(0) ? ' dc-flip' : '')}>
        <path className="dc-iron" d="M58 80h126q-4 17-26 17H84q-22 0-26-17zM60 83H8" />
        <path className="dc-plate" d="M250 90h112q-14 8-34 8h-44q-20 0-34-8z" />
        <path className="dc-toss" d="M190 34q24-26 50-8" /><path className="dc-toss" d="m228 12 13 15-19 5" />
      </Drawing>
      <Tile n={1 + pick(8, 4)} color={color + 1} look="flat" x={side(1.21)} y={.67} size={.24} />
      <Tile n={1 + pick(8, 2)} color={color + 2} look="flat" x={side(1.21)} y={.42} size={.24} />
      <Tile n={1 + pick(8, 3)} color={color + 3} look="flat" x={side(1.3)} y={.15} size={.24} turn={side(0) ? 9 : -9} />
      {[0, 1, 2].map(i => <Tile key={i} n={group ? number : number + i} color={group ? color + i : color} look="flat lit"
        x={side(3.06)} y={.78 - i * .25} size={.24} />)}
    </>;
  },
  // Una rotllana de fitxes que es donen la mà. N’hi ha tres que ja poden marxar.
  remisardana({ lap, pick }) {
    const color = pick(4), number = 1 + pick(6, 1), group = lap % 2 === 0, first = lap * 4;
    const ring = [[.98, .24], [1.66, .2], [2.34, .2], [3.02, .24], [3.4, .54], [2.72, .8], [2, .82], [1.28, .8], [.6, .54]];
    return <>
      <Drawing className="dc-ring"><path d="M98 24Q200 16 302 24 344 30 340 54 336 76 272 80 200 84 128 80 64 76 60 54 56 30 98 24Z" /></Drawing>
      {ring.map(([x, y], i) => {
        const turn = (i + first) % 9, free = turn < 3;
        return <Tile key={i} n={free ? number + (group ? 0 : turn) : 1 + (number + turn * 4) % 9} color={free ? group ? color + turn : color : color + turn * 3 + lap}
          look={free ? 'lit' : undefined} x={x} y={y} size={.36} />;
      })}
    </>;
  },
  // Una ratxa empeny una escala o un grup contra una pedra.
  remivent({ lap, side, pick }) {
    const color = pick(4), number = 1 + pick(6, 1), group = lap % 3 === 1, flip = side(0) === 4;
    return <>
      <Drawing className={'dc-gust' + (flip ? ' dc-flip' : '')}>
        <path d="M8 34q28-12 54 0t52-1M2 54q30-12 60 0t62 0M20 74q24-10 46 0t44-1" />
      </Drawing>
      {[0, 1, 2].map(i => <Tile key={i} n={number + (group ? 0 : flip ? 2 - i : i)} color={group ? color + i : color}
        x={flip ? 1.25 + i * .57 : 1.61 + i * .57} />)}
      <Shape kind="rock" x={side(3.35)} size={.62} />
    </>;
  },
  // Escames encavalcades. Només les de sota de tot són lliures.
  remipinya({ side, pick }) {
    const color = pick(4), number = 2 + pick(5, 1);
    return <>
      {[0, 1, 2, 3].map(i => <Tile key={i} n={number + i % 3} color={color + i} look="dim" x={side(.72 + i * .56)} y={.34} size={.56} />)}
      {[0, 1, 2].map(i => <Tile key={'f' + i} n={number + (i + 1) % 3} color={color + i + 2} x={side(1 + i * .56)} y={.66} size={.56} />)}
      <Tile n={number} color={color + 1} x={side(3.45)} y={.55} size={.48} turn={side(0) ? -18 : 18} />
    </>;
  },
  // Una línia que esclata entre fitxes soltes.
  remicrackdia({ lap, side, pick }) {
    const color = pick(4), number = 1 + pick(5, 1);
    return <>
      <Tile n={1 + pick(8, 2)} color={color + 3} x={side(.4)} size={.46} />
      {[0, 1, 2].map(i => <Tile key={i} n={lap % 2 ? number + i : number} color={lap % 2 ? color : color + i} look="lit" x={1.36 + i * .64} size={.58} />)}
      <Tile n={1 + pick(8, 3)} color={color + 2} x={side(3.6)} size={.46} />
      <Shape kind="spark" x={1.02} y={.2} size={.26} /><Shape kind="spark" x={2.98} y={.8} size={.3} /><Shape kind="spark" x={2.05} y={.1} size={.18} />
    </>;
  },
  // Un intent amb els marcs de color i una fitxa encara amagada.
  remicodi({ lap, pick }) {
    const looks = (['ok', 'near', 'no', 'ok', 'near'] as const), hidden = lap % 4;
    return [0, 1, 2, 3].map(i => i === hidden
      ? <Tile key={i} n="?" color={3} look="back" x={.74 + i * .84} size={.6} />
      : <Tile key={i} n={1 + pick(5, i)} color={i + lap} look={looks[(i + lap) % looks.length]} x={.74 + i * .84} size={.6} />);
  },
  // Dues sumes: una és bona i l’altra, ratllada.
  remisospita({ side, pick }) {
    const a = 1 + pick(4), b = 1 + pick(4, 1), c = 1 + pick(4, 2), d = 1 + pick(4, 3);
    return <>
      <Tile n={a} color={pick(4, 1)} x={side(.42)} /><Tile n={b} color={pick(4, 2)} x={side(1.4)} />
      <Shape kind="sum" x={side(.91)} size={.44}>{a + b}</Shape>
      <Tile n={c} color={pick(4, 4)} x={side(2.6)} /><Tile n={d} color={pick(4, 5)} x={side(3.58)} />
      <Shape kind="sum dc-false" x={side(3.09)} size={.44}>{c + d + (c + d > 6 ? -1 : 1)}</Shape>
    </>;
  },
  // La corona salta fins a una fitxa que hi lliga.
  remisalts({ lap, side, pick }) {
    const color = pick(4), number = 1 + pick(7, 1), same = lap % 2 === 0;
    return <>
      <Shape kind="dot" x={side(.35)} size={.13} /><Shape kind="dot" x={side(3.7)} size={.1} />
      <Shape kind="dot" x={2} size={.1} />
      <Drawing className={'dc-jump' + (side(0) ? ' dc-flip' : '')}><path d="M112 26Q200-14 280 24" /><path d="m264 8 18 17-24 6" /></Drawing>
      <Tile n={number} color={color} look="crown" x={side(1.02)} y={.56} size={.58} />
      <Tile n={same ? number : number + 1} color={same ? color + 1 : color} x={side(3)} y={.56} size={.58} />
    </>;
  },
  // Fitxes unides pel color o pel número.
  remiponts({ side, pick }) {
    const color = pick(4), number = 1 + pick(4, 1), other = 1 + number % 4;
    const row = [[number, color], [other, color], [other, color + 1], [number, color + 2]];
    return <>
      <Shape kind="bridge" x={side(1.05)} size={.42} /><Shape kind="bridge" x={side(1.98)} size={.42} />
      {row.map(([n, c], i) => <Tile key={i} n={n} color={c} x={side(.58 + i * .94)} size={.6} />)}
    </>;
  },
  // Piles a mig endreçar i un lloc buit.
  remipiles({ lap, side, pick }) {
    const color = pick(4), number = 1 + pick(6, 1);
    const piles = [[3, 0], [2, 1], [0, 0], [3, 2]];
    return piles.map(([height, turn], i) => height
      ? Array.from({ length: height }, (_, n) => <Tile key={i + '-' + n} n={i === 3 ? 1 + pick(8, n + 4) : i ? number + 1 - n : number}
        color={i === 0 ? color + n : i === 1 ? color : pick(4, n + turn + lap)} x={side(.56 + i * .96)} y={.29 + n * .21} size={.52} look={n < height - 1 ? 'under' : undefined} />)
      : <Shape key={i} kind="slot" x={side(.56 + i * .96)} size={.56} />);
  },
  // Una escala que puja de l’1 al 5.
  remigraons({ side, pick }) {
    const color = pick(4);
    return <>
      <Drawing className={'dc-stairs' + (side(0) ? ' dc-flip' : '')}><path d="M14 100V87h72V77h74V67h74V57h74V47h78v53z" /></Drawing>
      {[0, 1, 2, 3, 4].map(i => <Tile key={i} n={i + 1} color={color} x={side(.5 + i * .74)} y={.66 - i * .1} size={.42} />)}
    </>;
  },
  // Un tobogan que baixa del 6 a l’1.
  togans({ side, pick }) {
    const color = pick(4);
    return <>
      <Drawing className={'dc-slide' + (side(0) ? ' dc-flip' : '')}>
        <path className="dc-ladder" d="M18 22v74m24-74v74M18 40h24M18 58h24M18 76h24" />
        <path d="M30 26c70-4 84 14 140 32s110 24 206 22" />
      </Drawing>
      {[[.5, .24], [1.06, .3], [1.62, .46], [2.2, .62], [2.8, .72], [3.42, .76]].map(([x, y], i) =>
        <Tile key={i} n={6 - i} color={color} x={side(x)} y={y} size={.42} turn={(side(0) ? -1 : 1) * [4, 14, 18, 12, 4, 0][i]} />)}
    </>;
  },
};

export function Scene({ game, lap }: { game: CircuitId; lap: number }) {
  return scenes[game]({
    lap, side: x => lap % 2 ? 4 - x : x,
    pick: (count, salt = 0) => (lap * 5 + salt * 7 + (lap >> 2) + (lap * salt) % 3) % count,
  });
}
