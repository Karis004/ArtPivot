import React, { useEffect, useRef, useState } from 'react';
import './PreviewPane.css';
import { ArtPeriod, Artwork } from '../types/timeline';
import { markdownToHtml } from '../utils/markdown';
import DetailMetadata from './DetailMetadata';
import { References } from './References';

export type PreviewDetail =
  | { type: 'artwork'; artwork: Artwork; period?: ArtPeriod }
  | { type: 'period'; period: ArtPeriod };

interface Props {
  open: boolean;
  detail?: PreviewDetail;
  formatYear: (year: number) => string;
  onClose: () => void;
  onSwitchToModal: () => void;
  onEdit: () => void;
}

const PreviewPane: React.FC<Props> = ({ open, detail, formatYear, onClose, onSwitchToModal, onEdit }) => {
  const previous = useRef(detail);
  if (detail) previous.current = detail;
  const [present, setPresent] = useState(open);
  useEffect(() => {
    if (open) { setPresent(true); return; }
    const timer = setTimeout(() => setPresent(false), 240);
    return () => clearTimeout(timer);
  }, [open]);
  const shown = detail || previous.current;
  if ((!open && !present) || !shown) return null;

  const renderArtwork = (art: Artwork, period?: ArtPeriod) => (
    <div className="ppane-body">
      <div className="ppane-media">
        {art.imageUrl ? (
          <img className="ppane-media-img" src={art.imageUrl} alt={art.title} />
        ) : (
          <div className="ppane-media-fallback"><span>No Image</span></div>
        )}
      </div>
      <div className="ppane-content">
        <h3 className="ppane-title">{art.title}</h3>
        <DetailMetadata artist={art.artist} date={formatYear(art.year)} period={period?.name} />
        {art.description && (
          <div className="ppane-desc" dangerouslySetInnerHTML={{ __html: markdownToHtml(art.description) }} />
        )}
        <References items={art.references} />
      </div>
    </div>
  );

  const renderPeriod = (p: ArtPeriod) => (
    <div className="ppane-body">
      <div className="ppane-media">
        {p.imageUrl ? (
          <img className="ppane-media-img" src={p.imageUrl} alt={p.name} />
        ) : (
          <div className="ppane-media-fallback"><span>No Image</span></div>
        )}
      </div>
      <div className="ppane-content">
        <h3 className="ppane-title">{p.name}</h3>
        <DetailMetadata date={p.startYear === p.endYear ? formatYear(p.startYear) : `${formatYear(p.startYear)} – ${formatYear(p.endYear)}`} />
        {p.description && (
          <div className="ppane-desc" dangerouslySetInnerHTML={{ __html: markdownToHtml(p.description) }} />
        )}
        <References items={p.references} />
      </div>
    </div>
  );

  return (
    <aside className={`preview-pane ${open ? 'is-open' : 'is-closing'}`} aria-label="Details panel" aria-hidden={!open}>
      <div className="ppane-header">
        <div className="ppane-actions">
          <button className="ppane-btn ppane-btn--ghost" disabled={!open} onClick={onEdit} title="Edit">Edit</button>
          <button className="ppane-btn" disabled={!open} onClick={onSwitchToModal} title="Open details">Open details</button>
          <button className="ppane-btn ppane-btn--ghost" disabled={!open} onClick={onClose} title="Close">Close</button>
        </div>
      </div>
      {shown.type === 'artwork' ? renderArtwork(shown.artwork, shown.period) : renderPeriod(shown.period)}
    </aside>
  );
};

export default PreviewPane;
