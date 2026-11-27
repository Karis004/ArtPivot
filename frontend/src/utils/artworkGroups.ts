import { Artwork } from '../types/timeline';

export const ARTWORK_WIDTH = 180;
export const ARTWORK_HEIGHT = 135;
export const GROUP_SPACING = ARTWORK_HEIGHT + 24 + 12;

/** A group occupies one image row plus its caption. Compare with the group's
 * actual anchor, not the previous work: close neighbors must not form an
 * unlimited chain that collapses a whole century into one group. */
export function groupArtworks(artworks: Artwork[], yearToPixel: (year: number) => number) {
  const sorted = artworks.filter(art => Number.isFinite(art.year)).slice().sort((a, b) => a.year - b.year || a.id.localeCompare(b.id));
  const groups: { id: string; year: number; pixel: number; list: Artwork[] }[] = [];
  sorted.forEach(art => {
    const pixel = yearToPixel(art.year);
    const previous = groups[groups.length - 1];
    if (previous && pixel - previous.pixel < GROUP_SPACING) previous.list.push(art);
    else groups.push({ id: art.id, year: art.year, pixel, list: [art] });
  });
  return groups;
}
