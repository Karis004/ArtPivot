export interface ReferenceLink { label: string; url: string; }

export interface Artwork {
  id: string;
  title: string;
  artist: string;
  year: number;
  imageUrl: string;
  description: string;
  periodId: string; // 关联的艺术时期
  references?: ReferenceLink[];
}

export type PeriodKind = 'era' | 'event';
export type TimelineMode = 'eras' | 'classic';

export interface ArtPeriod {
  id: string;
  name: string;
  startYear: number;
  endYear: number;
  color: string;
  description: string;
  imageUrl: string;
  kind?: PeriodKind;
  references?: ReferenceLink[];
}
