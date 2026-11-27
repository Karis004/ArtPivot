import React, { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { tickInterval } from '../utils/timelineViewport';
import { ArtPeriod, Artwork } from '../types/timeline';

interface Props {
  periods: ArtPeriod[];
  artworks: Artwork[];
  yearToPercent: (year: number) => number;
  formatYear: (year: number) => string;
  minYear: number;
  maxYear: number;
  layoutHeight?: number;
}

type PeriodPoint = {
  id: string;
  year: number;
  variant: 'period-start' | 'period-end' | 'period-mixed';
  label: string;
};

const TimelineAxis: React.FC<Props> = ({ periods, artworks, yearToPercent, formatYear, minYear, maxYear, layoutHeight }) => {
  const axisRef = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState({ start: 0, end: 1 });
  useLayoutEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const rect = axisRef.current?.getBoundingClientRect();
      if (!rect?.height) return;
      const next = { start: Math.max(0, (-rect.top - window.innerHeight * 2) / rect.height), end: Math.min(1, (-rect.top + window.innerHeight * 3) / rect.height) };
      setVisible(previous => previous.start === next.start && previous.end === next.end ? previous : next);
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(update); };
    update();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    window.addEventListener('artpivot:viewportchange', update);
    return () => { cancelAnimationFrame(frame); window.removeEventListener('scroll', schedule); window.removeEventListener('resize', schedule); window.removeEventListener('artpivot:viewportchange', update); };
  }, [layoutHeight]);
  const majorTicks = useMemo(() => {
    const totalYears = Math.max(1, maxYear - minYear);
    const ticks: number[] = [];
    const interval = layoutHeight ? tickInterval(totalYears, layoutHeight) : Math.max(100, Math.round(totalYears / 20));
    const first = minYear + totalYears * visible.start;
    const last = minYear + totalYears * visible.end;
    let currentTick = Math.ceil(first / interval) * interval;
    while (currentTick <= last) {
      if (currentTick >= minYear) {
        ticks.push(currentTick);
      }
      currentTick += interval;
    }
    return ticks;
  }, [minYear, maxYear, layoutHeight, visible]);

  const periodPoints = useMemo<PeriodPoint[]>(() => {
    const grouped = new Map<number, { labels: string[]; hasStart: boolean; hasEnd: boolean }>();

    periods.forEach(period => {
      const entries = [
        { year: period.startYear, label: `${period.name} start`, type: 'start' as const },
        { year: period.endYear, label: `${period.name} end`, type: 'end' as const }
      ];
      entries.forEach(({ year, label, type }) => {
        const bucket = grouped.get(year) ?? { labels: [], hasStart: false, hasEnd: false };
        bucket.labels.push(label);
        if (type === 'start') bucket.hasStart = true;
        else bucket.hasEnd = true;
        grouped.set(year, bucket);
      });
    });

    return Array.from(grouped.entries())
      .map(([year, bucket]) => {
        const variant: PeriodPoint['variant'] = bucket.hasStart && bucket.hasEnd
          ? 'period-mixed'
          : bucket.hasEnd
            ? 'period-end'
            : 'period-start';
        return {
          id: `period-point-${year}-${bucket.labels.length}`,
          year,
          variant,
          label: bucket.labels.join(' / ')
        };
      })
      .sort((a, b) => a.year - b.year);
  }, [periods]);

  // 右侧作品的时间点不再在轴上显示，改由右侧 Sidebar 分组左上角显示标签

  return (
    <div ref={axisRef} className="timeline-axis">
      <div className="axis-line"></div>

      {majorTicks.map((year) => (
        <div key={`tick-${year}`} className="major-tick" style={{ top: `${yearToPercent(year)}%` }}>
          <div className="tick-label">{formatYear(year)}</div>
        </div>
      ))}

      {periodPoints.map((point) => (
        <div
          key={point.id}
          className={`time-point period-point ${point.variant}`}
          style={{ top: `${yearToPercent(point.year)}%` }}
          title={`${formatYear(point.year)} · ${point.label}`}
          aria-label={`${formatYear(point.year)} · ${point.label}`}
          data-year={point.year}
        >
          <div className={`time-dot${point.variant === 'period-end' ? ' time-dot--end' : point.variant === 'period-mixed' ? ' time-dot--mixed' : ''}`} />
        </div>
      ))}

      {/* no artwork points on axis */}
    </div>
  );
};

export default TimelineAxis;
