import React from 'react';
import { ArtPeriod, Artwork, TimelineMode } from '../types/timeline';
import './VerticalTimeline.css';
import { useTimelinePosition } from '../hooks/useTimelinePosition';
import PeriodsSidebar from './PeriodsSidebar';
import TimelineAxis from './TimelineAxis';
import ArtworksSidebar from './ArtworksSidebar';
import './EraRail.css';
import { useTimelineViewport } from '../hooks/useTimelineViewport';
import TimelineZoom from './TimelineZoom';
import TimelineScroll from './TimelineScroll';

interface Props {
  periods: ArtPeriod[];
  artworks: Artwork[];
  onSelectArtwork?: (a: Artwork, p?: ArtPeriod) => void;
  onSelectPeriod?: (p: ArtPeriod) => void;
  selectedArtworkId?: string;
  selectedPeriodId?: string;
  mode?: TimelineMode;
  ready?: boolean;
  showZoom?: boolean;
}

const VerticalTimeline: React.FC<Props> = ({ periods, artworks, onSelectArtwork, onSelectPeriod, selectedArtworkId, selectedPeriodId, mode = 'classic', ready = true, showZoom = true }) => {
  const { minYear, maxYear, dataMinYear, dataMaxYear, yearToPercent, formatYear } = useTimelinePosition(periods, artworks);
  const { gridRef, zoom, height, changeZoom } = useTimelineViewport(minYear, maxYear, ready);

  return (
    <>
    {showZoom && <div className="timeline-controls"><TimelineZoom zoom={zoom} onChange={changeZoom} disabled={!ready} /><TimelineScroll disabled={!ready} /></div>}
    <div ref={gridRef} style={{ height, visibility: ready ? 'visible' : 'hidden' }} className={`timeline-grid-container${mode === 'eras' ? ' era-layout' : ''}`}>
      <PeriodsSidebar periods={periods} yearToPercent={yearToPercent} formatYear={formatYear} onSelectPeriod={onSelectPeriod} selectedPeriodId={selectedPeriodId} mode={mode} minYear={minYear} maxYear={maxYear} firstYear={dataMinYear} lastYear={dataMaxYear} layoutHeight={height} />
      <TimelineAxis
        periods={mode === 'eras' ? [] : periods}
        artworks={artworks}
        yearToPercent={yearToPercent}
        formatYear={formatYear}
        minYear={minYear}
        maxYear={maxYear}
        layoutHeight={height}
      />
      <ArtworksSidebar periods={periods} artworks={artworks} yearToPercent={yearToPercent} formatYear={formatYear} onSelectArtwork={onSelectArtwork} selectedArtworkId={selectedArtworkId} layoutHeight={height} />
    </div>
    </>
  );
};

export default VerticalTimeline;
