export const VIEWPORT_KEY = 'artpivot.timeline.viewport.v1';
export const BASE_HEIGHT = 22500;
export const MIN_ZOOM = .25;
export const MAX_ZOOM = 8;
export const clampZoom = (zoom: number) => Number.isFinite(zoom) ? Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, zoom)) : 1;
export const yearAt = (offset: number, height: number, min: number, max: number) => min + Math.max(0, Math.min(1, offset / Math.max(1, height))) * (max - min);
export const scrollForYear = (year: number, height: number, min: number, max: number, origin: number, screenY: number) =>
  Math.max(0, origin + Math.max(0, Math.min(1, (year - min) / Math.max(1, max - min))) * height - screenY);

export function readViewport(): { zoom: number; year: number | null } {
  try {
    const value = JSON.parse(localStorage.getItem(VIEWPORT_KEY) || 'null');
    if (value?.version !== 1 || typeof value.zoom !== 'number' || !Number.isFinite(value.zoom)) return { zoom: 1, year: null };
    return { zoom: clampZoom(value.zoom), year: typeof value.year === 'number' && Number.isFinite(value.year) ? value.year : null };
  } catch { return { zoom: 1, year: null }; }
}

export function tickInterval(years: number, height: number) {
  const target = Math.max(.01, years / Math.max(1, height) * 320);
  const power = 10 ** Math.floor(Math.log10(target));
  return Math.max(1, [1, 2, 5, 10].map(step => step * power).find(step => step >= target) || power * 10);
}
