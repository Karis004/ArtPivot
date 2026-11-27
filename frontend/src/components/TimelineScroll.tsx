import React, { useEffect, useRef, useState } from 'react';
import './TimelineScroll.css';

const metrics = () => {
  const height = document.scrollingElement?.scrollHeight || document.documentElement.scrollHeight;
  const max = Math.max(0, height - window.innerHeight);
  return { max, progress: max ? Math.max(0, Math.min(1, window.scrollY / max)) : 0, ratio: height ? Math.min(1, window.innerHeight / height) : 1 };
};

export default function TimelineScroll({ disabled }: { disabled: boolean }) {
  const [view, setView] = useState(metrics);
  const frame = useRef(0);
  useEffect(() => {
    const update = () => { frame.current = 0; setView(metrics()); };
    const schedule = () => { if (!frame.current) frame.current = requestAnimationFrame(update); };
    const observer = new ResizeObserver(schedule);
    observer.observe(document.documentElement);
    observer.observe(document.body);
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    window.addEventListener('artpivot:viewportchange', schedule);
    schedule();
    return () => {
      cancelAnimationFrame(frame.current); observer.disconnect();
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      window.removeEventListener('artpivot:viewportchange', schedule);
    };
  }, []);
  const blocked = disabled || !view.max;
  const move = (progress: number, smooth = false) => {
    const next = Math.max(0, Math.min(1, progress));
    const current = metrics();
    window.scrollTo({ top: current.max * next, behavior: smooth && !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'smooth' : 'auto' });
    if (!smooth) setView({ ...current, progress: next });
  };
  return <div className="timeline-scroll" role="group" aria-label="Timeline navigation">
    <button type="button" aria-label="Go to start" title="Go to start" disabled={blocked} onClick={() => move(0, true)}>↑</button>
    <div className="timeline-scroll-track">
      <input type="range" min={0} max={1000} step={1} value={Math.round(view.progress * 1000)} aria-label="Timeline position" aria-orientation="vertical" aria-valuetext={`${Math.round(view.progress * 100)}% through the timeline`} disabled={blocked} onChange={event => move(Number(event.target.value) / 1000)} />
      <span className="timeline-scroll-rail" aria-hidden="true"><span className="timeline-scroll-thumb" style={{ top: `${view.progress * 100}%`, height: `${Math.max(8, view.ratio * 100)}%`, transform: `translate(-50%, -${view.progress * 100}%)` }} /></span>
    </div>
    <button type="button" aria-label="Go to end" title="Go to end" disabled={blocked} onClick={() => move(1, true)}>↓</button>
  </div>;
}
