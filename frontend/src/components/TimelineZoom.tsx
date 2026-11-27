import React from 'react';
import { MAX_ZOOM, MIN_ZOOM } from '../utils/timelineViewport';
import './TimelineZoom.css';

interface Props { zoom: number; onChange: (zoom: number) => void; disabled: boolean; }
const TimelineZoom: React.FC<Props> = ({ zoom, onChange, disabled }) => (
  <div className="timeline-zoom" role="group" aria-label="Timeline zoom">
    <button type="button" aria-label="Zoom in" title="Zoom in" disabled={disabled || zoom >= MAX_ZOOM} onClick={() => onChange(zoom * 2 ** .25)}>+</button>
    <div className="timeline-zoom-track">
      <input type="range" aria-label="Timeline zoom level" aria-orientation="vertical" aria-valuetext={`${Math.round(zoom * 100)}%, up to zoom in`} min={-2} max={3} step={.02} value={Math.log2(zoom)} disabled={disabled} onChange={event => onChange(2 ** Number(event.target.value))} />
      <span className="timeline-zoom-rail" aria-hidden="true"><span className="timeline-zoom-thumb" style={{ top: `${(3 - Math.log2(zoom)) / 5 * 100}%` }} /></span>
    </div>
    <button type="button" aria-label="Zoom out" title="Zoom out" disabled={disabled || zoom <= MIN_ZOOM} onClick={() => onChange(zoom / 2 ** .25)}>−</button>
    <span className="timeline-zoom-value" aria-hidden="true">{Math.round(zoom * 100)}%</span>
    <button type="button" className="timeline-zoom-reset" aria-label="Reset zoom" title="Reset to 100%" disabled={disabled} onClick={() => onChange(1)}>
      <svg viewBox="0 0 20 20" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 7a6.5 6.5 0 1 1-.5 6M4 2.5V7h4.5" /></svg>
    </button>
  </div>
);
export default TimelineZoom;
