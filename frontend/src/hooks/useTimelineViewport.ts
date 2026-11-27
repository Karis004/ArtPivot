import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { BASE_HEIGHT, clampZoom, readViewport, scrollForYear, VIEWPORT_KEY, yearAt } from '../utils/timelineViewport';

// Zoom changes the shared coordinate surface, never the dimensions of the cards.
export function useTimelineViewport(minYear: number, maxYear: number, ready: boolean) {
  const gridRef = useRef<HTMLDivElement>(null);
  const [saved] = useState(readViewport);
  const [zoom, setZoom] = useState(saved.zoom);
  const height = BASE_HEIGHT * zoom;
  const metrics = useRef({ minYear, maxYear, zoom, height });
  const restored = useRef(false);
  const pending = useRef<{ zoom: number; year: number } | null>(null);
  const anchor = useRef<number | null>(null);
  const frame = useRef(0);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const lastYear = useRef<number | null>(null);
  const readingY = () => {
    const header = document.querySelector('.app-header')?.getBoundingClientRect().height || 52;
    return header + Math.max(0, window.innerHeight - header) * .45;
  };
  const currentYear = useCallback(() => {
    const rect = gridRef.current?.getBoundingClientRect();
    const m = metrics.current;
    return rect ? yearAt(readingY() - rect.top, m.height, m.minYear, m.maxYear) : lastYear.current ?? m.minYear;
  }, []);
  const moveToYear = useCallback((year: number) => {
    const rect = gridRef.current?.getBoundingClientRect();
    const m = metrics.current;
    if (rect) window.scrollTo({ top: scrollForYear(year, m.height, m.minYear, m.maxYear, rect.top + window.scrollY, readingY()), behavior: 'auto' });
    window.dispatchEvent(new Event('artpivot:viewportchange'));
    lastYear.current = currentYear();
  }, [currentYear]);
  const save = useCallback(() => {
    if (!restored.current) return;
    try { localStorage.setItem(VIEWPORT_KEY, JSON.stringify({ version: 1, zoom: metrics.current.zoom, year: currentYear() })); } catch { /* Browser storage may be unavailable. Zoom still works. */ }
  }, [currentYear]);

  useLayoutEffect(() => {
    if (!ready) return;
    const old = metrics.current;
    const boundsChanged = old.minYear !== minYear || old.maxYear !== maxYear;
    const year = !restored.current ? saved.year : anchor.current ?? (boundsChanged ? currentYear() : null);
    metrics.current = { minYear, maxYear, zoom, height };
    restored.current = true;
    if (year !== null) moveToYear(year);
    lastYear.current = currentYear();
    anchor.current = null;
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(save, 180);
  }, [ready, minYear, maxYear, zoom, height, saved, currentYear, moveToYear, save]);

  const changeZoom = useCallback((next: number) => {
    if (!restored.current) return;
    pending.current = { zoom: clampZoom(next), year: pending.current?.year ?? currentYear() };
    if (frame.current) return;
    frame.current = requestAnimationFrame(() => {
      frame.current = 0;
      const update = pending.current;
      pending.current = null;
      if (update && update.zoom !== metrics.current.zoom) { anchor.current = update.year; setZoom(update.zoom); }
    });
  }, [currentYear]);

  useEffect(() => {
    const previous = window.history.scrollRestoration;
    window.history.scrollRestoration = 'manual';
    const onScroll = () => {
      if (!restored.current) return;
      lastYear.current = currentYear();
      clearTimeout(saveTimer.current);
      saveTimer.current = setTimeout(save, 180);
    };
    const onResize = () => { if (restored.current && lastYear.current !== null) { moveToYear(lastYear.current); onScroll(); } };
    const onVisibility = () => { if (document.visibilityState === 'hidden') save(); };
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onResize);
    window.addEventListener('pagehide', save);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      clearTimeout(saveTimer.current);
      cancelAnimationFrame(frame.current);
      save();
      window.history.scrollRestoration = previous;
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('pagehide', save);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [currentYear, moveToYear, save]);
  return { gridRef, zoom, height, changeZoom };
}
