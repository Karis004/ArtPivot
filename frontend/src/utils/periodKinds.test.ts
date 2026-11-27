import { ArtPeriod } from '../types/timeline';
import { activeEras, getPeriodKind, layoutEraBands } from './periodKinds';

const period = (id: string, startYear: number, endYear: number, name = id): ArtPeriod => ({ id, name, startYear, endYear, color: '#1e6bd6', description: '', imageUrl: '' });

test('explicit category overrides the backward-compatible interpretation', () => {
  expect(getPeriodKind(period('a', 1400, 1600))).toBe('era');
  expect(getPeriodKind(period('a', 1905, 1905))).toBe('event');
  expect(getPeriodKind(period('a', 1545, 1563, 'Council of Trent'))).toBe('event');
  expect(getPeriodKind(period('a', 1917, 1918, 'World War I '))).toBe('event');
  expect(getPeriodKind({ ...period('a', 1905, 1905), kind: 'era' })).toBe('era');
  expect(getPeriodKind({ ...period('a', 1400, 1600), kind: 'event' })).toBe('event');
});

test('only overlapping eras share the rail width; unrelated eras use full width', () => {
  const eras = [period('ancient', -3500, -3000), period('outer', 330, 1450), period('inner', 1130, 1300), period('next', 1300, 1400), period('realism', 1840, 1880)];
  const bands = layoutEraBands(eras);
  expect(bands.find(band => band.period.id === 'ancient')!.lanes).toBe(1);
  expect(bands.find(band => band.period.id === 'outer')!.lanes).toBe(2);
  expect(bands.find(band => band.period.id === 'inner')!.lane).not.toBe(bands.find(band => band.period.id === 'outer')!.lane);
  expect(bands.find(band => band.period.id === 'inner')!.lane).toBe(bands.find(band => band.period.id === 'next')!.lane);
  expect(bands.find(band => band.period.id === 'realism')!.lanes).toBe(1);
  expect(eras[0].startYear).toBe(-3500);
});

test('reading context can show multiple simultaneous eras without filling historical gaps', () => {
  const eras = [period('a', 1700, 1789), period('b', 1780, 1840), period('c', 1900, 1914)];
  expect(activeEras(eras, 1785).map(era => era.id)).toEqual(['a', 'b']);
  expect(activeEras(eras, 1890)).toEqual([]);
  expect(activeEras(eras, 1905).map(era => era.id)).toEqual(['c']);
});

test('four concurrent eras use separate lanes and later eras reuse freed lanes', () => {
  const bands = layoutEraBands([period('a', 0, 100), period('b', 10, 60), period('c', 20, 50), period('d', 30, 40), period('e', 60, 80)]);
  expect(new Set(bands.slice(0, 4).map(band => band.lane)).size).toBe(4);
  bands.forEach(band => expect(band.lanes).toBe(4));
  expect(bands.find(band => band.period.id === 'e')!.lane).toBe(bands.find(band => band.period.id === 'b')!.lane);
});
