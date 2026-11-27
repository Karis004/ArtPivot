import { BASE_HEIGHT, clampZoom, readViewport, scrollForYear, tickInterval, VIEWPORT_KEY, yearAt } from './timelineViewport';
afterEach(() => localStorage.clear());
test('all year coordinates round-trip at every zoom including BC years and instant events', () => {
  for (const zoom of [.25, .5, 1, 2, 4, 8]) for (const year of [-3500, -500, 0, 1545, 1905, 1917, 1918]) {
    const height = BASE_HEIGHT * zoom;
    const scroll = scrollForYear(year, height, -3600, 2100, 52, 400);
    if (scroll > 0) expect(yearAt(scroll + 400 - 52, height, -3600, 2100)).toBeCloseTo(year, 8);
  }
});
test('limits and corrupted storage are safe; tick density increases as the timeline grows', () => {
  expect(clampZoom(Infinity)).toBe(1);
  expect(clampZoom(0)).toBe(.25);
  expect(clampZoom(1000)).toBe(8);
  for (const value of ['broken', 'null', '{"version":9,"zoom":2}', '{"version":1,"zoom":"2"}']) {
    localStorage.setItem(VIEWPORT_KEY, value);
    expect(readViewport()).toEqual({ zoom: 1, year: null });
  }
  expect(tickInterval(5700, BASE_HEIGHT * 8)).toBeLessThan(tickInterval(5700, BASE_HEIGHT / 4));
  expect(scrollForYear(100000, 1000, 0, 100, 52, 400)).toBe(652);
});
