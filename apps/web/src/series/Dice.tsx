import type { ReactNode } from 'react';
import { BackIcon, DausIcon } from '../components/icons';
import { InfoBar, shortDate, WinDialog, type DialogRef } from './Frame';
import type { Effort } from './progress';
import type { DiceRolls } from './usePath';

// Els reptes d’Avui no tenen nivells: després del repte, els daus liles obren
// una partida a l’atzar. El botó és igual a tots quatre jocs.

interface Props {
  path: DiceRolls;
  /** El tauler a l’atzar que es juga, o `null` al repte del dia. */
  index: number | null;
  onOpen(index: number): void;
}

/** Els daus. Des del repte del dia recuperen la partida a mitges, si n’hi ha. */
export function DiceButton({ path, index, onOpen, children }: Props & { children?: ReactNode }) {
  return <button type="button" className="mj-dice" aria-label={index === null ? 'Partida a l’atzar' : 'Una altra partida a l’atzar'}
    title="Partida a l’atzar" onClick={() => onOpen(index === null ? path.resume() : path.roll())}><DausIcon />{children}</button>;
}

interface BarProps extends Props {
  /** `label` és el repte d’un altre dia. */
  today: { day: string; label?: string; open(): void };
  /** Els reptes d’altres dies, al joc que en té. */
  past?: { box: DialogRef; content: ReactNode };
  detail?: ReactNode;
  left: ReactNode;
  ratio: number;
}

/** El repte del dia i els daus. */
export function DiceBar({ path, index, onOpen, today, past, detail, left, ratio }: BarProps) {
  const title = 'Avui · ' + shortDate(today.day);
  return <>
    <InfoBar detail={detail ?? (index !== null && 'A l’atzar')} left={left} ratio={ratio}
      end={<div className="mj mj-dice-end"><DiceButton path={path} index={index} onOpen={onOpen} /></div>}>
      {index !== null ? <button type="button" className="mj-level" onClick={today.open} aria-label="Torna al repte del dia"><BackIcon /> Avui</button>
        : past ? <button type="button" className="mj-level" onClick={() => past.box.current?.showModal()} aria-label={(today.label ?? title) + ', tria un altre dia'}>
          {today.label ?? title} <span aria-hidden="true">⌄</span></button>
        : <span className="mj-day">{today.label ?? title}</span>}
    </InfoBar>
    {past && <dialog ref={past.box} className="mj mj-dialog mj-past" aria-labelledby="mj-past">
      <h2 id="mj-past">Tria un dia</h2>
      {past.content}
      <form method="dialog"><button className="mj-primary">Tanca</button></form>
    </dialog>}
  </>;
}

interface WinProps extends Props {
  index: number;
  title: string;
  effort: Effort;
  third?: string;
  onToday(): void;
  onHome(): void;
}

/** Una partida a l’atzar resolta: els daus en porten una altra. */
export function DiceWin({ path, index, onOpen, onToday, ...win }: WinProps) {
  return <WinDialog {...win}
    main={close => <div className="mj-dice-main"><DiceButton path={path} index={index} onOpen={next => close(() => onOpen(next))}>Una altra</DiceButton></div>}
    more={close => <>
      <button type="button" onClick={() => close(() => onOpen(index))}>Repeteix</button>
      <button type="button" onClick={() => close(onToday)}>Avui</button>
    </>} />;
}
