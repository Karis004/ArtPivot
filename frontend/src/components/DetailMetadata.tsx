import React from 'react';
import './DetailMetadata.css';

interface Props { artist?: string; date: string; period?: string; }

export default function DetailMetadata({ artist, date, period }: Props) {
  return <div className="detail-metadata">
    <div className="detail-metadata-row">
      {artist && <span>{artist}</span>}
      <span>{date}</span>
    </div>
    {period && <div className="detail-metadata-period">{period}</div>}
  </div>;
}
