import React, { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ArtPeriod } from '../types/timeline';
import { activeEras, layoutEraBands } from '../utils/periodKinds';

interface Props {
  periods: ArtPeriod[];
  minYear: number;
  maxYear: number;
  firstYear: number;
  lastYear: number;
  yearToPercent: (year: number) => number;
  formatYear: (year: number) => string;
  onSelectPeriod?: (period: ArtPeriod) => void;
  selectedPeriodId?: string;
  layoutHeight?: number;
}

const EraRail: React.FC<Props> = ({ periods, minYear, maxYear, firstYear, lastYear, yearToPercent, formatYear, onSelectPeriod, selectedPeriodId, layoutHeight }) => {
  const railRef = useRef<HTMLElement>(null);
  const [view, setView] = useState({ year: minYear, height: 0 });
  const bands = useMemo(() => layoutEraBands(periods), [periods]);
  const current = useMemo(() => activeEras(periods, view.year), [periods, view.year]);

  useLayoutEffect(() => {
    const rail = railRef.current;
    if (!rail) return;
    const header = document.querySelector('.app-header');
    const context = rail.querySelector('.era-context');
    let frame = 0;
    const update = () => {
      frame = 0;
      const rect = rail.getBoundingClientRect();
      if (rect.height <= 0) return;
      const headerHeight = header?.getBoundingClientRect().height ?? 50;
      const readingY = headerHeight + Math.max(0, window.innerHeight - headerHeight) * 0.45;
      const firstOffset = yearToPercent(firstYear) / 100 * rect.height;
      const lastOffset = yearToPercent(lastYear) / 100 * rect.height;
      const offset = Math.max(firstOffset, Math.min(lastOffset, readingY - rect.top));
      rail.style.setProperty('--era-reading-top', `${offset}px`);
      rail.style.setProperty('--era-header-height', `${headerHeight}px`);
      rail.style.setProperty('--era-context-height', `${context?.getBoundingClientRect().height ?? 80}px`);
      const year = Math.round(minYear + offset / rect.height * (maxYear - minYear));
      setView(previous => previous.year === year && previous.height === rect.height ? previous : { year, height: rect.height });
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(update); };
    update();
    const observer = new ResizeObserver(schedule);
    observer.observe(rail);
    if (header) observer.observe(header);
    if (context) observer.observe(context);
    window.addEventListener('scroll', schedule, { passive: true, capture: true });
    window.addEventListener('resize', schedule);
    window.addEventListener('artpivot:viewportchange', update);
    return () => {
      observer.disconnect();
      window.removeEventListener('scroll', schedule, true);
      window.removeEventListener('resize', schedule);
      window.removeEventListener('artpivot:viewportchange', update);
      cancelAnimationFrame(frame);
    };
  }, [minYear, maxYear, firstYear, lastYear, yearToPercent, layoutHeight]);

  return (
    <aside ref={railRef} className="era-rail" aria-label="Eras">
      <div className="era-context" aria-label="Current eras">
        <div className="era-context-heading"><span>Now</span><span>{formatYear(view.year)}</span></div>
        <div className="era-context-names" title={current.map(period => period.name).join(' · ')}>{current.length ? current.map(period => period.name).join(' · ') : 'No era recorded'}</div>
      </div>
      {bands.map(({ period, start, end, lane, lanes }) => {
        const top = yearToPercent(start);
        const height = yearToPercent(end) - top;
        const pixels = view.height * height / 100;
        const range = start === end ? formatYear(start) : `${formatYear(start)} – ${formatYear(end)}`;
        return (
          <div key={period.id} className={`era-band${current.some(item => item.id === period.id) ? ' is-current' : ''}${selectedPeriodId === period.id ? ' is-selected' : ''}${lanes >= 3 ? ' is-narrow' : ''}`}
            role="button" tabIndex={0} aria-label={period.name} aria-pressed={selectedPeriodId === period.id} title={`${period.name} · ${range}`}
            onClick={() => onSelectPeriod?.(period)} onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onSelectPeriod?.(period); } }}
            data-era-id={period.id} data-start-year={start} data-end-year={end} data-lane={lane} data-lanes={lanes}
            style={{ top: `${top}%`, height: `${height}%`, left: `calc(${lane / lanes * 100}% + 3px)`, width: `calc(${100 / lanes}% - 6px)` }}>
            <div className={`era-band-label${pixels > 0 && pixels < 62 ? ' is-short' : ''}`}>
              <span className="era-band-name">{period.name}</span>
              <span className="era-band-years">{range}</span>
            </div>
          </div>
        );
      })}
      <div className="era-reading-line" aria-hidden="true" />
    </aside>
  );
};

export default EraRail;
