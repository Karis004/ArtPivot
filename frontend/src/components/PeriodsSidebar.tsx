import React, { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ArtPeriod, TimelineMode } from '../types/timeline';
import PeriodBlock from './PeriodBlock';
import { positionPeriodLabels } from '../utils/periodLabels';
import { getPeriodKind } from '../utils/periodKinds';
import EraRail from './EraRail';

interface Props {
  periods: ArtPeriod[];
  yearToPercent: (year: number) => number;
  formatYear: (year: number) => string;
  onSelectPeriod?: (p: ArtPeriod) => void;
  selectedPeriodId?: string;
  mode?: TimelineMode;
  minYear?: number;
  maxYear?: number;
  firstYear?: number;
  lastYear?: number;
  layoutHeight?: number;
}

const PeriodsSidebar: React.FC<Props> = ({ periods, yearToPercent, formatYear, onSelectPeriod, selectedPeriodId, mode = 'classic', minYear = 0, maxYear = 1, firstYear = minYear, lastYear = maxYear, layoutHeight }) => {
  const eras = useMemo(() => periods.filter(period => getPeriodKind(period) === 'era'), [periods]);
  const displayed = useMemo(() => mode === 'eras' ? periods.filter(period => getPeriodKind(period) === 'event') : periods, [mode, periods]);
  const containerRef = useRef<HTMLDivElement>(null);
  const [labelOffsets, setLabelOffsets] = useState<Map<string, number>>(new Map());
  const [leaders, setLeaders] = useState<{ id: string; points: string }[]>([]);
  useLayoutEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const blocks = Array.from(container.querySelectorAll<HTMLElement>('.period-block'));
    const update = () => {
      const origin = container.getBoundingClientRect();
      const labels = blocks.map(block => {
        const rect = block.getBoundingClientRect();
        const card = block.querySelector<HTMLElement>('.period-mini-card')!;
        const cardRect = card.getBoundingClientRect();
        return { id: block.dataset.periodId!, center: rect.top - origin.top + rect.height / 2, height: cardRect.height, right: cardRect.right - origin.left };
      });
      const centers = positionPeriodLabels(labels, origin.height);
      const next = new Map(labels.map(label => [label.id, centers.get(label.id)! - label.center]));
      if (mode === 'eras') {
        const width = origin.width;
        setLeaders(labels.map(label => ({ id: label.id, points: `${label.right},${centers.get(label.id)} ${Math.min(width - 6, label.right + 6)},${centers.get(label.id)} ${width},${label.center}` })));
      }
      setLabelOffsets(previous => previous.size === next.size && Array.from(next).every(([id, value]) => Math.abs((previous.get(id) ?? Infinity) - value) < 0.1) ? previous : next);
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(container);
    blocks.forEach(block => observer.observe(block.querySelector('.period-mini-card')!));
    return () => observer.disconnect();
  }, [displayed, mode, yearToPercent, layoutHeight]);
  return (
    <div className={`left-sidebar${mode === 'eras' ? ' era-events-sidebar' : ''}`}>
      {mode === 'eras' && <EraRail periods={eras} minYear={minYear} maxYear={maxYear} firstYear={firstYear} lastYear={lastYear} yearToPercent={yearToPercent} formatYear={formatYear} onSelectPeriod={onSelectPeriod} selectedPeriodId={selectedPeriodId} layoutHeight={layoutHeight} />}
      <div ref={containerRef} className="periods-container">
        {mode === 'eras' && <div className="events-heading">Events</div>}
        {mode === 'eras' && <svg className="event-label-leaders" aria-hidden="true">{leaders.map(leader => <polyline key={leader.id} points={leader.points} />)}</svg>}
        {displayed.map(period => (
          <PeriodBlock
            key={`period-${period.id}`}
            period={period}
            startPercent={yearToPercent(period.startYear)}
            endPercent={yearToPercent(period.endYear)}
            formatYear={formatYear}
            onClick={onSelectPeriod}
            selected={selectedPeriodId === period.id}
            labelOffset={labelOffsets.get(period.id)}
            showYears={mode === 'eras'}
            appearance={mode === 'eras' ? 'event' : 'classic'}
          />
        ))}
      </div>
    </div>
  );
};

export default PeriodsSidebar;
