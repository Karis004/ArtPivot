import React, { useMemo } from 'react';
import { ArtPeriod, Artwork } from '../types/timeline';
import ArtworkCard from './ArtworkCard';
import { ARTWORK_HEIGHT, ARTWORK_WIDTH, groupArtworks } from '../utils/artworkGroups';

interface Props {
  periods: ArtPeriod[];
  artworks: Artwork[];
  yearToPercent: (year: number) => number;
  formatYear: (year: number) => string;
  onSelectArtwork?: (a: Artwork, p?: ArtPeriod) => void;
  selectedArtworkId?: string;
  layoutHeight?: number;
}

const ArtworksSidebar: React.FC<Props> = ({ periods, artworks, yearToPercent, formatYear, onSelectArtwork, selectedArtworkId, layoutHeight = 22500 }) => {
  const buckets = useMemo(() => groupArtworks(artworks, year => yearToPercent(year) / 100 * layoutHeight), [artworks, yearToPercent, layoutHeight]);

  return (
    <div className="right-sidebar">
      <div className="artworks-container">
        {buckets.map(({ id, list }) => {
          // 标签到组：用该组中最早年份
          const earliest = list[0].year;
          const minY = earliest;
          const maxY = list[list.length - 1].year;
          const label = minY === maxY ? formatYear(minY)
            : minY >= 0 ? `${minY || 1}–${maxY || 1} AD`
            : maxY < 0 ? `${Math.abs(minY)}–${Math.abs(maxY)} BC`
            : `${formatYear(minY)} – ${formatYear(maxY)}`;
          const fullRange = minY === maxY ? formatYear(minY) : `${formatYear(minY)} – ${formatYear(maxY)}`;
          const top = yearToPercent(earliest);
          return (
            <div key={`artwork-bucket-${id}`} className="artwork-bucket" data-start-year={minY} data-end-year={maxY} style={{ top: `${top}%` }}>
              <div className="artwork-bucket-label" title={fullRange}>({label})</div>
              <ArtworkBucketRow
                artworks={list}
                periods={periods}
                formatYear={formatYear}
                onSelectArtwork={onSelectArtwork}
                selectedArtworkId={selectedArtworkId}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default ArtworksSidebar;

// 自适应堆叠/平铺的分组行组件
// 可调参数：
const CARD_WIDTH = ARTWORK_WIDTH;
const GAP = 12;        // 卡片间距（仅在平铺时生效）
const HEIGHT = ARTWORK_HEIGHT;

interface RowProps {
  artworks: Artwork[];
  periods: ArtPeriod[];
  formatYear: (year: number) => string;
  onSelectArtwork?: (a: Artwork, p?: ArtPeriod) => void;
  selectedArtworkId?: string;
}

const ArtworkBucketRow: React.FC<RowProps> = ({ artworks, periods, formatYear, onSelectArtwork, selectedArtworkId }) => {
  const periodMap = useMemo(() => new Map(periods.map(p => [p.id, p])), [periods]);

  const count = artworks.length;

  // Keep the same DOM in both layouts; resizing must not remount image rows.
  return (
    <div
      className="artwork-bucket-row artwork-bucket-row--stacked"
      style={{ position: 'relative', height: `${HEIGHT}px` }}
    >
      {artworks.map((art, i) => {
        const period = periodMap.get(art.periodId);
        // The browser resolves the row width in the same layout pass. No
        // observer/setState round trip or flat/stack DOM swap during a slide.
        const left = `clamp(0px, calc(${i / Math.max(1, count - 1)} * (100% - ${CARD_WIDTH}px)), ${i * (CARD_WIDTH + GAP)}px)`;
        return (
          <div
            key={`artwork-card-${art.id}`}
            className="artwork-card-inline"
            style={{ left, top: 0, position: 'absolute' }}
          >
            <div className={selectedArtworkId === art.id ? 'is-selected' : undefined}>
              <ArtworkCard artwork={art} period={period} formatYear={formatYear} onClick={onSelectArtwork} />
            </div>
          </div>
        );
      })}
    </div>
  );
};
