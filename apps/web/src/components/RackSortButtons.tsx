import type { SortBy } from '../game/rackOrder';

interface Props {
  onSort(by: SortBy): void;
  compact?: boolean;
}

export function RackSortButtons({ onSort, compact = false }: Props) {
  return (
    <>
      <button type="button" className="link" onClick={() => onSort('numero')}>
        {compact ? 'números' : 'per número'}
      </button>
      <button type="button" className="link" onClick={() => onSort('color')}>
        {compact ? 'colors' : 'per color'}
      </button>
    </>
  );
}
