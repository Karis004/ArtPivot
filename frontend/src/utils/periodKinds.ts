import { ArtPeriod, PeriodKind } from '../types/timeline';

// Compatibility for the existing mixed collection; explicit user choices win.
const legacyEvents = new Set(['council of trent', 'isaac newton', 'french revolution', 'albert einstein', 'world war i']);

export function getPeriodKind(period: ArtPeriod): PeriodKind {
  if (period.kind === 'era' || period.kind === 'event') return period.kind;
  return period.startYear === period.endYear || legacyEvents.has(period.name.trim().toLowerCase()) ? 'event' : 'era';
}

export function layoutEraBands(periods: ArtPeriod[]) {
  const sorted = periods.filter(p => Number.isFinite(p.startYear) && Number.isFinite(p.endYear))
    .map(period => ({ period, start: Math.min(period.startYear, period.endYear), end: Math.max(period.startYear, period.endYear), lane: 0, lanes: 1 }))
    .sort((a, b) => a.start - b.start || b.end - a.end || a.period.id.localeCompare(b.period.id));
  let cluster: typeof sorted = [];
  let clusterEnd = -Infinity;
  let laneEnds: number[] = [];
  const closeCluster = () => cluster.forEach(band => { band.lanes = laneEnds.length; });
  sorted.forEach(band => {
    if (band.start >= clusterEnd) {
      closeCluster();
      cluster = [];
      laneEnds = [];
    }
    let lane = laneEnds.findIndex(end => end <= band.start);
    if (lane < 0) lane = laneEnds.length;
    band.lane = lane;
    laneEnds[lane] = band.end;
    cluster.push(band);
    clusterEnd = cluster.length === 1 ? band.end : Math.max(clusterEnd, band.end);
  });
  closeCluster();
  return sorted;
}

export function activeEras(periods: ArtPeriod[], year: number) {
  return periods.filter(period => Math.min(period.startYear, period.endYear) <= year && Math.max(period.startYear, period.endYear) >= year);
}
