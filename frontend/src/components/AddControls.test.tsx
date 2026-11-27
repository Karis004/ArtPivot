import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import AddControls from './AddControls';
import { api } from '../services/api';

jest.mock('../services/api', () => ({ ...jest.requireActual('../services/api'), api: { get: jest.fn(), post: jest.fn() } }));
beforeEach(() => { jest.clearAllMocks(); localStorage.setItem('ai.apiKey', 'test-key'); localStorage.setItem('ai.model', 'test-model'); localStorage.setItem('ai.baseUrl', 'https://example.com/v1/chat/completions'); });

test('a partially failed import retries only unsaved items and uses real period IDs', async () => {
  (api.get as jest.Mock).mockResolvedValue({ data: { ok: true, list: [] } });
  (api.post as jest.Mock).mockImplementation((url: string) => Promise.resolve({ data: url.endsWith('read-doc')
    ? { ok: true, text: 'Example document' }
    : { ok: true, periods: [{ name: 'New period', startYear: 1400, kind: 'era' }], artworks: [
      { title: 'One', artist: 'Artist', year: 1500, periodName: 'New period' },
      { title: 'Two', artist: 'Artist', year: 1501, periodName: 'New period' }
    ] }
  }));
  const onAddPeriod = jest.fn().mockImplementation(period => Promise.resolve({ ...period, id: 'real-period-id' }));
  const onAddArtwork = jest.fn()
    .mockImplementationOnce(artwork => Promise.resolve({ ...artwork, id: 'real-one' }))
    .mockRejectedValueOnce(new Error('offline'))
    .mockImplementationOnce(artwork => Promise.resolve({ ...artwork, id: 'real-two' }));
  const close = jest.fn();
  render(<AddControls periods={[]} onAddPeriod={onAddPeriod} onAddArtwork={onAddArtwork}
    showPeriod={false} setShowPeriod={jest.fn()} showArtwork={false} setShowArtwork={jest.fn()}
    showAiImport={true} setShowAiImport={close} />);
  fireEvent.change(screen.getByLabelText('Word file (.docx)'), { target: { files: [new File(['document'], 'sample.docx')] } });
  fireEvent.click(screen.getByRole('button', { name: 'Extract' }));
  await waitFor(() => expect(screen.getByRole('button', { name: 'Import' })).toBeEnabled());
  fireEvent.click(screen.getByRole('button', { name: 'Import' }));
  await screen.findByRole('alert');
  expect(close).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Import' }));
  await waitFor(() => expect(close).toHaveBeenCalledWith(false));
  expect(onAddPeriod).toHaveBeenCalledTimes(1);
  expect(onAddPeriod.mock.calls[0][0].endYear).toBe(1400);
  expect(onAddArtwork).toHaveBeenCalledTimes(3);
  expect(onAddArtwork.mock.calls.map(call => call[0].title)).toEqual(['One', 'Two', 'Two']);
  expect(onAddArtwork.mock.calls.every(call => call[0].periodId === 'real-period-id')).toBe(true);
});

test('malformed extracted records cannot be saved', async () => {
  (api.get as jest.Mock).mockResolvedValue({ data: { ok: true, list: [] } });
  (api.post as jest.Mock).mockImplementation((url: string) => Promise.resolve({ data: url.endsWith('read-doc') ? { ok: true, text: 'Document' } : { ok: true, artworks: [{ title: { invalid: true }, artist: 'A', year: { invalid: true } }], periods: [] } }));
  const addArtwork = jest.fn();
  render(<AddControls periods={[]} onAddPeriod={jest.fn()} onAddArtwork={addArtwork} showPeriod={false} setShowPeriod={jest.fn()} showArtwork={false} setShowArtwork={jest.fn()} showAiImport setShowAiImport={jest.fn()} />);
  fireEvent.change(screen.getByLabelText('Word file (.docx)'), { target: { files: [new File(['document'], 'sample.docx')] } });
  fireEvent.click(screen.getByRole('button', { name: 'Extract' }));
  await waitFor(() => expect(screen.getByRole('button', { name: 'Import' })).toBeEnabled());
  fireEvent.click(screen.getByRole('button', { name: 'Import' }));
  expect(screen.getByRole('alert')).toHaveTextContent('missing a title');
  expect(addArtwork).not.toHaveBeenCalled();
});

test('AI import requires saved URL, model and key before making extraction requests', async () => {
  localStorage.removeItem('ai.model');
  (api.get as jest.Mock).mockResolvedValue({ data: { ok: true, list: [] } });
  render(<AddControls periods={[]} onAddPeriod={jest.fn()} onAddArtwork={jest.fn()} showPeriod={false} setShowPeriod={jest.fn()} showArtwork={false} setShowArtwork={jest.fn()} showAiImport setShowAiImport={jest.fn()} />);
  fireEvent.change(screen.getByLabelText('Word file (.docx)'), { target: { files: [new File(['document'], 'sample.docx')] } });
  fireEvent.click(screen.getByRole('button', { name: 'Extract' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Set API URL, model and key');
  expect(api.post).not.toHaveBeenCalled();
});
