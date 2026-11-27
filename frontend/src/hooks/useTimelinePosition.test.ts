import { renderHook } from '@testing-library/react';
import { useTimelinePosition } from './useTimelinePosition';
import { Artwork } from '../types/timeline';

const artwork = (year: number): Artwork => ({ id: String(year), title: 'Art', artist: 'Artist', year, imageUrl: '', description: '', periodId: '' });

test('empty and invalid data keep all coordinates finite', () => {
  const { result } = renderHook(() => useTimelinePosition([], [artwork(NaN), artwork(Infinity)]));
  expect(Number.isFinite(result.current.minYear)).toBe(true);
  expect(Number.isFinite(result.current.maxYear)).toBe(true);
  expect(Number.isFinite(result.current.yearToPercent(NaN))).toBe(true);
});

test('one dated item is centered without dividing by zero', () => {
  const { result } = renderHook(() => useTimelinePosition([], [artwork(1500)]));
  expect(result.current.totalYears).toBeGreaterThan(0);
  expect(result.current.yearToPercent(1500)).toBe(50);
});

test('normal data retains the original linear scale and two-percent buffer', () => {
  const { result } = renderHook(() => useTimelinePosition([], [artwork(-3500), artwork(1962)]));
  const buffer = Math.round((1962 + 3500) * 0.02);
  expect(result.current.minYear).toBe(-3500 - buffer);
  expect(result.current.maxYear).toBe(1962 + buffer);
  const positions = [-1000, 0, 1000].map(result.current.yearToPercent);
  expect(positions[1] - positions[0]).toBeCloseTo(positions[2] - positions[1]);
});

test('BC/AD formatting and clamping retain original behavior', () => {
  const { result } = renderHook(() => useTimelinePosition([], [artwork(-1), artwork(1)]));
  expect(result.current.yearToPercent(-1000)).toBe(0);
  expect(result.current.yearToPercent(1000)).toBe(100);
  expect(result.current.formatYear(-3500)).toBe('3500 BC');
  expect(result.current.formatYear(1500)).toBe('1500 AD');
});
