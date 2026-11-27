import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import TimelineScroll from './TimelineScroll';

let scroll = 0, height = 10000;
let resize: ResizeObserverCallback;
const originalScroll = Object.getOwnPropertyDescriptor(window, 'scrollY');
const originalHeight = Object.getOwnPropertyDescriptor(window, 'innerHeight');
const originalDocumentHeight = Object.getOwnPropertyDescriptor(document.documentElement, 'scrollHeight');
beforeEach(() => {
  jest.useFakeTimers(); scroll = 0; height = 10000;
  Object.defineProperty(window, 'scrollY', { configurable: true, get: () => scroll });
  Object.defineProperty(window, 'innerHeight', { configurable: true, value: 1000 });
  Object.defineProperty(document.documentElement, 'scrollHeight', { configurable: true, get: () => height });
  window.ResizeObserver = class { constructor(callback: ResizeObserverCallback) { resize = callback; } observe() {} unobserve() {} disconnect() {} } as unknown as typeof ResizeObserver;
  jest.spyOn(window, 'scrollTo').mockImplementation((options: any) => { scroll = options.top; window.dispatchEvent(new Event('scroll')); });
});
afterEach(() => {
  jest.useRealTimers(); jest.restoreAllMocks();
  if (originalScroll) Object.defineProperty(window, 'scrollY', originalScroll);
  if (originalHeight) Object.defineProperty(window, 'innerHeight', originalHeight);
  if (originalDocumentHeight) Object.defineProperty(document.documentElement, 'scrollHeight', originalDocumentHeight);
  else delete (document.documentElement as any).scrollHeight;
});

test('dragging uses the full document range, and mouse scrolling updates the control', () => {
  render(<TimelineScroll disabled={false} />);
  fireEvent.change(screen.getByRole('slider', { name: 'Timeline position' }), { target: { value: '500' } });
  expect(window.scrollTo).toHaveBeenLastCalledWith({ top: 4500, behavior: 'auto' });
  scroll = 7200; fireEvent.scroll(window); act(() => jest.advanceTimersByTime(30));
  expect(screen.getByRole('slider')).toHaveValue('800');
});

test('start/end shortcuts and resized timeline bounds use fresh measurements', () => {
  render(<TimelineScroll disabled={false} />);
  fireEvent.click(screen.getByRole('button', { name: 'Go to end' }));
  expect(window.scrollTo).toHaveBeenLastCalledWith({ top: 9000, behavior: 'smooth' });
  height = 20000;
  act(() => { resize([], {} as ResizeObserver); jest.advanceTimersByTime(30); });
  fireEvent.click(screen.getByRole('button', { name: 'Go to end' }));
  expect(window.scrollTo).toHaveBeenLastCalledWith({ top: 19000, behavior: 'smooth' });
  fireEvent.click(screen.getByRole('button', { name: 'Go to start' }));
  expect(window.scrollTo).toHaveBeenLastCalledWith({ top: 0, behavior: 'smooth' });
});

test('a page that fits has no scroll range', () => {
  height = 700; render(<TimelineScroll disabled={false} />);
  expect(screen.getByRole('slider')).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Go to end' })).toBeDisabled();
});
