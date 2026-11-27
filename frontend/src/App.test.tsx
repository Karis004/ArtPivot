import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import App from './App';
import { api } from './services/api';

jest.mock('./services/api', () => ({
  ...jest.requireActual('./services/api'),
  api: { get: jest.fn(), post: jest.fn(), put: jest.fn(), delete: jest.fn() }
}));

const period = { _id: 'p1', name: 'Renaissance', startYear: 1400, endYear: 1600, color: '#123456' };
const artwork = { _id: 'a1', title: 'Piece', artist: 'Artist', year: 1500, periodId: 'p1' };
const get = api.get as jest.Mock;
beforeAll(() => {
  window.scrollTo = jest.fn();
  window.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} } as unknown as typeof ResizeObserver;
});
beforeEach(() => {
  jest.clearAllMocks();
  localStorage.clear();
  window.history.replaceState(null, '', '/');
  get.mockImplementation((url: string) => Promise.resolve({ data: { ok: true, list: url === '/api/periods' ? [period] : [artwork] } }));
});

test('artwork era and references update together and are retained after reopening and reloading', async () => {
  const secondEra = { ...period, _id: 'p2', name: 'Baroque', startYear: 1600, endYear: 1700 };
  get.mockImplementation((url: string) => Promise.resolve({ data: { ok: true, list: url === '/api/periods' ? [period, secondEra] : [artwork] } }));
  (api.put as jest.Mock).mockResolvedValue({ data: { ok: true } });
  const { unmount } = render(<App />);
  fireEvent.click(await screen.findByRole('button', { name: 'Piece · 1500 AD' }));
  fireEvent.click(screen.getByRole('button', { name: 'Edit' }));
  fireEvent.change(screen.getByLabelText('Era'), { target: { value: 'p2' } });
  fireEvent.click(screen.getByRole('button', { name: 'Add link' }));
  fireEvent.change(screen.getByLabelText('Reference title 1'), { target: { value: 'Wikipedia' } });
  fireEvent.change(screen.getByLabelText('Reference URL 1'), { target: { value: 'https://en.wikipedia.org/wiki/Art' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));
  expect(await screen.findByRole('link', { name: 'Wikipedia' })).toBeVisible();
  expect(document.querySelector('.detail-metadata-period')).toHaveTextContent('Baroque');
  const payload = (api.put as jest.Mock).mock.calls[0][1];
  expect(payload).toEqual(expect.objectContaining({ periodId: 'p2', references: [{ label: 'Wikipedia', url: 'https://en.wikipedia.org/wiki/Art' }] }));
  fireEvent.click(screen.getByRole('button', { name: 'Close details' }));
  fireEvent.click(screen.getByRole('button', { name: 'Piece · 1500 AD' }));
  expect(screen.getByRole('link', { name: 'Wikipedia' })).toBeVisible();
  unmount();
  get.mockImplementation((url: string) => Promise.resolve({ data: { ok: true, list: url === '/api/periods' ? [period, secondEra] : [{ ...artwork, ...payload }] } }));
  render(<App />);
  fireEvent.click(await screen.findByRole('button', { name: 'Piece · 1500 AD' }));
  expect(screen.getByRole('link', { name: 'Wikipedia' })).toBeVisible();
});

test('failed initial load offers retry and then renders real cards', async () => {
  get.mockRejectedValueOnce(new Error('Network unavailable'));
  render(<App />);
  expect(await screen.findByRole('alert')).toHaveTextContent('Network unavailable');
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  expect(await screen.findByRole('button', { name: 'Piece · 1500 AD' })).toBeVisible();
});

test('editing an artwork sends one PUT and updates the title only after success', async () => {
  (api.put as jest.Mock).mockResolvedValue({ data: { ok: true } });
  render(<App />);
  fireEvent.click(await screen.findByRole('button', { name: 'Piece · 1500 AD' }));
  fireEvent.click(screen.getByRole('button', { name: 'Edit' }));
  const title = await screen.findByDisplayValue('Piece');
  fireEvent.change(title, { target: { value: 'Updated piece' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));
  expect(await screen.findByRole('button', { name: 'Updated piece · 1500 AD' })).toBeVisible();
  expect(api.put).toHaveBeenCalledTimes(1);
});

test('deleting an artwork sends one DELETE', async () => {
  jest.spyOn(window, 'confirm').mockReturnValue(true);
  (api.delete as jest.Mock).mockResolvedValue({ data: { ok: true } });
  render(<App />);
  fireEvent.click(await screen.findByRole('button', { name: 'Piece · 1500 AD' }));
  fireEvent.click(screen.getByRole('button', { name: 'Open details' }));
  fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
  await waitFor(() => expect(screen.queryByRole('button', { name: 'Piece · 1500 AD' })).toBeNull());
  expect(api.delete).toHaveBeenCalledTimes(1);
});

test('editing a period sends one PUT and refreshes its label', async () => {
  (api.put as jest.Mock).mockResolvedValue({ data: { ok: true } });
  render(<App />);
  fireEvent.click(await screen.findByRole('button', { name: 'Renaissance' }));
  fireEvent.click(screen.getByRole('button', { name: 'Edit' }));
  fireEvent.change(await screen.findByDisplayValue('Renaissance'), { target: { value: 'Updated period' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));
  expect(await screen.findByRole('button', { name: 'Updated period' })).toBeVisible();
  expect(api.put).toHaveBeenCalledTimes(1);
});

test('deleting a period sends one DELETE and preserves its artworks', async () => {
  jest.spyOn(window, 'confirm').mockReturnValue(true);
  (api.delete as jest.Mock).mockResolvedValue({ data: { ok: true } });
  render(<App />);
  fireEvent.click(await screen.findByRole('button', { name: 'Renaissance' }));
  fireEvent.click(screen.getByRole('button', { name: 'Open details' }));
  fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
  await waitFor(() => expect(screen.queryByRole('button', { name: 'Renaissance' })).toBeNull());
  expect(screen.getByRole('button', { name: 'Piece · 1500 AD' })).toBeVisible();
  expect(api.delete).toHaveBeenCalledTimes(1);
});

test('a failed create retains the draft and allows a successful retry', async () => {
  (api.post as jest.Mock).mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce({ data: { item: { ...artwork, _id: 'a2', title: 'New piece' } } });
  render(<App />);
  await screen.findByRole('button', { name: 'Piece · 1500 AD' });
  fireEvent.click(screen.getByRole('button', { name: 'Open menu' }));
  fireEvent.click(screen.getByRole('menuitem', { name: 'Add artwork' }));
  const fields = screen.getAllByRole('textbox');
  fireEvent.change(fields[0], { target: { value: 'New piece' } });
  fireEvent.change(fields[1], { target: { value: 'Artist' } });
  fireEvent.change(screen.getByRole('spinbutton'), { target: { value: '1500' } });
  fireEvent.click(screen.getByRole('button', { name: 'Add' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Save failed');
  expect(screen.getByDisplayValue('New piece')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Add' }));
  expect(await screen.findByRole('button', { name: 'New piece · 1500 AD' })).toBeVisible();
});

test('the menu has separate creation actions and old classic links use the current view', async () => {
  window.history.replaceState(null, '', '/?timeline=classic');
  const { container } = render(<App />);
  await screen.findByRole('button', { name: 'Renaissance' });
  expect(container.querySelector('.era-rail')).not.toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Open menu' }));
  expect(screen.getAllByRole('menuitem')).toHaveLength(5);
  expect(screen.getByRole('menuitem', { name: 'Add era' })).toBeVisible();
  expect(screen.getByRole('menuitem', { name: 'Add event' })).toBeVisible();
  expect(screen.queryByText('Switch to classic view')).toBeNull();
  fireEvent.click(screen.getByRole('menuitem', { name: 'Add event' }));
  expect(screen.getByRole('dialog', { name: 'Add event' })).toBeVisible();
  expect(screen.getByRole('radio', { name: 'Single year' })).toBeChecked();
  expect(screen.queryByRole('slider')).toBeNull();
});

test('menu creation saves explicit era and event categories and artwork associations offer only eras', async () => {
  (api.post as jest.Mock).mockImplementation((_url: string, payload: object) => Promise.resolve({ data: { ok: true, item: { _id: JSON.stringify(payload), ...payload } } }));
  render(<App />);
  await screen.findByRole('button', { name: 'Piece · 1500 AD' });
  fireEvent.click(screen.getByRole('button', { name: 'Open menu' }));
  fireEvent.click(screen.getByRole('menuitem', { name: 'Add era' }));
  fireEvent.change(screen.getByLabelText('Era name'), { target: { value: 'New era' } });
  fireEvent.change(screen.getByLabelText('Start year'), { target: { value: '1600' } });
  fireEvent.change(screen.getByLabelText('End year'), { target: { value: '1700' } });
  fireEvent.click(screen.getByRole('button', { name: 'Add' }));
  expect(await screen.findByRole('button', { name: 'New era' })).toBeVisible();
  expect(api.post).toHaveBeenLastCalledWith('/api/periods', expect.objectContaining({ kind: 'era', startYear: 1600, endYear: 1700 }));
  fireEvent.click(screen.getByRole('button', { name: 'Open menu' }));
  fireEvent.click(screen.getByRole('menuitem', { name: 'Add event' }));
  fireEvent.change(screen.getByLabelText('Event name'), { target: { value: 'New event' } });
  fireEvent.change(screen.getByLabelText('Year'), { target: { value: '1905' } });
  fireEvent.click(screen.getByRole('button', { name: 'Add' }));
  expect(await screen.findByRole('button', { name: 'New event 1905 AD' })).toBeVisible();
  expect(api.post).toHaveBeenLastCalledWith('/api/periods', expect.objectContaining({ kind: 'event', startYear: 1905, endYear: 1905 }));
  fireEvent.click(screen.getByRole('button', { name: 'Open menu' }));
  fireEvent.click(screen.getByRole('menuitem', { name: 'Add artwork' }));
  expect(screen.getByRole('option', { name: 'New era' })).toBeVisible();
  expect(screen.queryByRole('option', { name: 'New event' })).toBeNull();
});

test('changing an era to an event saves its category and moves it to event nodes', async () => {
  (api.put as jest.Mock).mockResolvedValue({ data: { ok: true } });
  const { container } = render(<App />);
  fireEvent.click(await screen.findByRole('button', { name: 'Renaissance' }));
  fireEvent.click(screen.getByRole('button', { name: 'Edit' }));
  fireEvent.change(await screen.findByLabelText('Type'), { target: { value: 'event' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));
  await waitFor(() => expect(container.querySelectorAll('.era-band')).toHaveLength(0));
  expect(container.querySelectorAll('.period-block')).toHaveLength(1);
  expect(container.querySelectorAll('.event-range')).toHaveLength(1);
  expect(container.querySelector('.time-point')).toBeNull();
  expect(screen.getByRole('button', { name: 'Renaissance 1400 AD - 1600 AD' })).toBeVisible();
  expect(api.put).toHaveBeenCalledTimes(1);
  expect(api.put).toHaveBeenCalledWith('/api/periods/p1', expect.objectContaining({ kind: 'event' }));
});

test('zoom changes one shared surface while era, instant event and artwork keep their year coordinates', async () => {
  const event = { ...period, _id: 'event', name: 'Instant event', startYear: 1500, endYear: 1500, kind: 'event' };
  get.mockImplementation((url: string) => Promise.resolve({ data: { ok: true, list: url === '/api/periods' ? [period, event] : [artwork] } }));
  const { container } = render(<App />);
  await screen.findByRole('button', { name: 'Piece · 1500 AD' });
  const surface = container.querySelector<HTMLElement>('.timeline-grid-container')!;
  const selectors = ['.era-band', '.event-block', '.artwork-bucket'];
  const positions = selectors.map(selector => container.querySelector<HTMLElement>(selector)!.style.top);
  fireEvent.change(screen.getByRole('slider', { name: 'Timeline zoom level' }), { target: { value: '1' } });
  await waitFor(() => expect(surface.style.height).toBe('45000px'));
  expect(selectors.map(selector => container.querySelector<HTMLElement>(selector)!.style.top)).toEqual(positions);
  expect(container.querySelectorAll('.event-node')).toHaveLength(1);
  expect(container.querySelector('.event-range')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Reset zoom' }));
  await waitFor(() => expect(surface.style.height).toBe('22500px'));
  expect(selectors.map(selector => container.querySelector<HTMLElement>(selector)!.style.top)).toEqual(positions);
});

test('zoom stays hidden while a detail pane or modal is open, including the exit animation', async () => {
  render(<App />);
  const piece = await screen.findByRole('button', { name: 'Piece · 1500 AD' });
  expect(screen.getByRole('slider', { name: 'Timeline zoom level' })).toHaveAttribute('aria-orientation', 'vertical');
  expect(screen.getByRole('slider', { name: 'Timeline position' })).toHaveAttribute('aria-orientation', 'vertical');
  fireEvent.click(piece);
  expect(screen.queryByRole('slider')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Close' }));
  expect(screen.queryByRole('slider')).toBeNull();
  expect(await screen.findByRole('slider', { name: 'Timeline zoom level' })).toBeVisible();
  expect(screen.queryByRole('complementary', { name: 'Details panel' })).toBeNull();
  fireEvent.click(piece);
  fireEvent.click(screen.getByRole('button', { name: 'Open details' }));
  expect(screen.getByRole('dialog', { name: 'Details' })).toBeVisible();
  expect(screen.queryByRole('slider')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Close details' }));
  expect(await screen.findByRole('slider', { name: 'Timeline zoom level' })).toBeVisible();
});
