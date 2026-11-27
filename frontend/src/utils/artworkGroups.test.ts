import { groupArtworks, GROUP_SPACING } from './artworkGroups';
import { Artwork } from '../types/timeline';
const art = (id: string, year: number): Artwork => ({ id, year, title: id, artist: '', periodId: '', imageUrl: '', description: '' });
test('group by available pixels, retain same-year works and never mutate data', () => {
  const items = Object.freeze([art('c', 1872), art('a', 1863), art('b', 1872)]);
  expect(groupArtworks([...items], year => year * 4)).toHaveLength(1);
  const expanded = groupArtworks([...items], year => year * 32);
  expect(expanded.map(group => group.list.map(item => item.id))).toEqual([['a'], ['b', 'c']]);
  expect(items[0].id).toBe('c');
});
test('adjacent close neighbors do not collapse an unbounded span into one group', () => {
  const groups = groupArtworks([art('a', -100), art('b', -90), art('c', -80), art('d', 0)], year => year * 10);
  expect(groups.map(group => group.list.map(item => item.id))).toEqual([['a', 'b'], ['c'], ['d']]);
  for (let i = 1; i < groups.length; i++) expect(groups[i].pixel - groups[i - 1].pixel).toBeGreaterThanOrEqual(GROUP_SPACING);
});
