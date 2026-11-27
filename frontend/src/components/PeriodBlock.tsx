import React from 'react';
import { ArtPeriod } from '../types/timeline';

interface Props {
  period: ArtPeriod;
  startPercent: number;
  endPercent: number;
  formatYear: (year: number) => string;
  onClick?: (period: ArtPeriod) => void;
  selected?: boolean;
  labelOffset?: number;
  showYears?: boolean;
  appearance?: 'classic' | 'event';
}

const PeriodBlock: React.FC<Props> = ({ period, startPercent, endPercent, formatYear, onClick, selected, labelOffset = 0, showYears = false, appearance = 'classic' }) => {
  // Bracket endpoints must use exactly the same coordinates as the year dots.
  // A minimum visual height stretches short historical ranges into other years.
  const top = Math.min(startPercent, endPercent);
  const height = Math.abs(endPercent - startPercent);
  const rangeLabel = `${formatYear(period.startYear)} - ${formatYear(period.endYear)}`;
  return (
    <div
      className={"period-block" + (appearance === 'event' ? ' event-block' : '') + (selected ? " is-selected" : "")}
      data-period-id={period.id}
      style={{
        top: `${top}%`,
        height: `${height}%`
      }}
      role="button"
      onClick={() => onClick?.(period)}
    >
      {/* 用于绘制中部竖线的伪元素承载（见 CSS: .period-block .period-content::before） */}
      {appearance === 'classic' ? <div className="period-content" aria-hidden="true" /> : (
        period.startYear === period.endYear
          ? <span className="event-node" aria-hidden="true" />
          : <span className="event-range" aria-hidden="true" />
      )}

      {/* 左侧小型信息卡片 */}
      <div className="period-mini-card" title={rangeLabel} style={labelOffset ? { top: `calc(50% + ${labelOffset}px)` } : undefined}>
        <h4>{period.name}</h4>
        {showYears && <div className="event-period-years">{period.startYear === period.endYear ? formatYear(period.startYear) : rangeLabel}</div>}
      </div>
    </div>
  );
};

export default PeriodBlock;
