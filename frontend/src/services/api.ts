import axios from 'axios';
import { ArtPeriod, Artwork } from '../types/timeline';
import { readReferences } from '../utils/references';

export const api = axios.create({ timeout: 20000 });
type PeriodRecord = Omit<ArtPeriod, 'id'> & { _id: string };
type ArtworkRecord = Omit<Artwork, 'id' | 'periodId'> & { _id: string; periodId?: string | null };
export const toPeriod = (p: PeriodRecord): ArtPeriod => ({
  id: String(p._id), name: p.name, startYear: p.startYear, endYear: p.endYear,
  color: p.color || '#1e6bd6', description: p.description || '', imageUrl: p.imageUrl || '',
  references: readReferences(p.references),
  kind: p.kind === 'era' || p.kind === 'event' ? p.kind : undefined
});
export const toArtwork = (a: ArtworkRecord): Artwork => ({
  id: String(a._id), title: a.title, artist: a.artist, year: a.year,
  imageUrl: a.imageUrl || '', description: a.description || '', periodId: a.periodId ? String(a.periodId) : '', references: readReferences(a.references)
});
export const getErrorMessage = (error: unknown): string => {
  const readable = (message: unknown) => typeof message === 'string' && !/[\u3400-\u9fff]/.test(message) ? message : 'Request failed. Please retry.';
  if (axios.isAxiosError(error)) {
    if (error.code === 'ECONNABORTED') return 'Request timed out. Please retry.';
    if (error.response?.status === 501) return 'This action is unavailable in the local preview.';
    return readable(error.response?.data?.error || 'Could not connect. Please retry.');
  }
  return readable(error instanceof Error ? error.message : 'Request failed. Please retry.');
};
