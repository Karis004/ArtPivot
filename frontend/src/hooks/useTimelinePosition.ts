import { useMemo } from 'react';
import { ArtPeriod, Artwork } from '../types/timeline';

interface TimelinePosition {
  minYear: number;
  maxYear: number;
  totalYears: number;
  dataMinYear: number;
  dataMaxYear: number;
  yearToPercent: (year: number) => number;
  formatYear: (year: number) => string;
}

export const useTimelinePosition = (periods: ArtPeriod[], artworks: Artwork[]): TimelinePosition => {
  return useMemo(() => {
    // 计算总时间跨度（包含缓冲区域）
    const allYears = [
      ...periods.flatMap(p => [p.startYear, p.endYear]),
      ...artworks.map(a => a.year)
    ].filter(Number.isFinite);
    
    const rawMinYear = allYears.length ? Math.min(...allYears) : 0;
    const rawMaxYear = allYears.length ? Math.max(...allYears) : 100;
    const rawTotalYears = rawMaxYear - rawMinYear;
    
    // 计算缓冲区域（上下各8%）
    const bufferYears = Math.max(1, Math.round(rawTotalYears * 0.02));
    const minYear = rawMinYear - bufferYears;
    const maxYear = rawMaxYear + bufferYears;
    const totalYears = maxYear - minYear;

    // 核心函数：年份转百分比位置（考虑缓冲）
    const yearToPercent = (year: number): number => {
      if (!Number.isFinite(year)) return 50;
      const rawPosition = ((year - minYear) / totalYears) * 100;
      return Math.max(0, Math.min(100, rawPosition));
    };

    // 格式化年份显示
    const formatYear = (year: number): string => {
      if (year < 0) return `${Math.abs(year)} BC`;
      if (year === 0) return '1 AD';
      return `${year} AD`;
    };

    return {
      minYear,
      maxYear,
      totalYears,
      dataMinYear: rawMinYear,
      dataMaxYear: rawMaxYear,
      yearToPercent,
      formatYear
    };
  }, [periods, artworks]);
};
