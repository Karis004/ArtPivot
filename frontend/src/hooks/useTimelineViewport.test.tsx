import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { useTimelineViewport } from './useTimelineViewport';
import { BASE_HEIGHT, VIEWPORT_KEY, yearAt } from '../utils/timelineViewport';

let scrollY = 0;
const originalScrollY = Object.getOwnPropertyDescriptor(window, 'scrollY')!;
function Harness({ ready = true, min = -3600, max = 2100 }) {
  const view = useTimelineViewport(min, max, ready);
  return <><div ref={view.gridRef} className="test-grid" style={{ height: view.height }} />
    <output>{view.zoom}</output><button onClick={() => view.changeZoom(2)}>zoom</button>
    <button onClick={() => { view.changeZoom(3); view.changeZoom(4); view.changeZoom(8); }}>drag</button></>;
}
const readingY = () => 52 + (innerHeight - 52) * .45;
const year = (zoom = 1, min = -3600, max = 2100) => yearAt(scrollY + readingY() - 52, BASE_HEIGHT * zoom, min, max);
beforeEach(() => {
  jest.useFakeTimers();
  localStorage.clear(); scrollY = 0;
  Object.defineProperty(window, 'scrollY', { configurable: true, get: () => scrollY });
  jest.spyOn(window, 'scrollTo').mockImplementation((options: any) => { scrollY = options.top; });
  jest.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function(this: HTMLElement) {
    return { top: 52 - scrollY, height: parseFloat(this.style.height) || 0, left: 0, right: 1000, bottom: 52 - scrollY + (parseFloat(this.style.height) || 0), width: 1000, x: 0, y: 52 - scrollY, toJSON() {} };
  });
});
afterEach(() => { jest.useRealTimers(); jest.restoreAllMocks(); Object.defineProperty(window, 'scrollY', originalScrollY); });

test('zoom and coalesced dragging keep the exact same reading year', () => {
  render(<Harness />);
  scrollY = 18000;
  fireEvent.scroll(window);
  const before = year();
  fireEvent.click(screen.getByText('zoom'));
  act(() => jest.advanceTimersByTime(30));
  expect(year(2)).toBeCloseTo(before, 8);
  fireEvent.click(screen.getByText('drag'));
  act(() => jest.advanceTimersByTime(30));
  expect(screen.getByRole('status')).toHaveTextContent('8');
  expect(year(8)).toBeCloseTo(before, 8);
  act(() => jest.advanceTimersByTime(200));
  const stored = JSON.parse(localStorage.getItem(VIEWPORT_KEY)!);
  expect(stored.zoom).toBe(8);
  expect(stored.year).toBeCloseTo(before, 7);
});

test('reload waits for data and restores both zoom and year instead of empty-data coordinates', () => {
  localStorage.setItem(VIEWPORT_KEY, JSON.stringify({ version: 1, zoom: 3, year: 1840 }));
  const { rerender, unmount } = render(<Harness ready={false} min={0} max={100} />);
  expect(window.scrollTo).not.toHaveBeenCalled();
  rerender(<Harness ready />);
  expect(year(3)).toBeCloseTo(1840, 8);
  scrollY -= 500;
  fireEvent.scroll(window);
  const moved = year(3);
  unmount();
  expect(JSON.parse(localStorage.getItem(VIEWPORT_KEY)!).year).toBeCloseTo(moved, 8);
  render(<Harness ready />);
  expect(year(3)).toBeCloseTo(moved, 8);
});

test('changing the dataset bounds preserves the reading year and blocked storage does not break zoom', () => {
  const { rerender } = render(<Harness />);
  scrollY = 18000;
  fireEvent.scroll(window);
  const before = year();
  rerender(<Harness min={-10000} max={3000} />);
  expect(year(1, -10000, 3000)).toBeCloseTo(before, 8);
  jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw Error('storage blocked'); });
  fireEvent.click(screen.getByText('zoom'));
  act(() => jest.advanceTimersByTime(250));
  expect(year(2, -10000, 3000)).toBeCloseTo(before, 8);
});
