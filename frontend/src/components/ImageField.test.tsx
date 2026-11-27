import React, { useState } from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import ImageField from './ImageField';
import { api } from '../services/api';
jest.mock('../services/api', () => ({ ...jest.requireActual('../services/api'), api: { post: jest.fn() } }));
beforeEach(() => jest.clearAllMocks());

function Field({ onBusy = jest.fn() }: { onBusy?: (value: boolean) => void }) {
  const [value, setValue] = useState('');
  return <ImageField id="image" value={value} onChange={setValue} onBusy={onBusy} disabled={false} showRemove />;
}

test('link import replaces the source with the hosted URL and locks duplicate uploads', async () => {
  let finish!: (result: unknown) => void;
  (api.post as jest.Mock).mockImplementation(() => new Promise(resolve => { finish = resolve; }));
  const onBusy = jest.fn(); render(<Field onBusy={onBusy} />);
  const input = screen.getByLabelText('Image URL');
  expect(screen.getByRole('button', { name: 'Upload link' })).toBeDisabled();
  fireEvent.change(input, { target: { value: 'file:///image.jpg' } });
  expect(screen.getByRole('button', { name: 'Upload link' })).toBeDisabled();
  fireEvent.change(input, { target: { value: 'https://images.example.com/render?id=1' } });
  fireEvent.click(screen.getByRole('button', { name: 'Upload link' }));
  expect(input).toBeDisabled(); expect(onBusy).toHaveBeenLastCalledWith(true);
  expect(screen.getByRole('button', { name: 'Upload image' })).toBeDisabled();
  fireEvent.click(screen.getByRole('button', { name: 'Uploading…' }));
  expect(api.post).toHaveBeenCalledTimes(1);
  expect(api.post).toHaveBeenCalledWith('/api/upload/image-url', { url: 'https://images.example.com/render?id=1' }, expect.objectContaining({ signal: expect.anything() }));
  await act(async () => { finish({ data: { ok: true, url: 'https://res.cloudinary.com/test/image/upload/p.jpg' } }); });
  expect(input).toHaveValue('https://res.cloudinary.com/test/image/upload/p.jpg');
  expect(screen.getByRole('status')).toHaveTextContent('Uploaded');
  expect(input).toBeEnabled(); expect(onBusy).toHaveBeenLastCalledWith(false);
  fireEvent.click(screen.getByRole('button', { name: 'Remove image' }));
  expect(input).toHaveValue(''); expect(screen.queryByRole('status')).toBeNull();
});

test('failed links keep the entered URL, display an error and allow retry', async () => {
  (api.post as jest.Mock).mockRejectedValue(new Error('Could not import this image.'));
  render(<Field />);
  const input = screen.getByLabelText('Image URL');
  fireEvent.change(input, { target: { value: 'https://example.com/missing.jpg' } });
  fireEvent.click(screen.getByRole('button', { name: 'Upload link' }));
  await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('Could not import this image.'));
  expect(input).toHaveValue('https://example.com/missing.jpg');
  expect(screen.getByRole('button', { name: 'Upload link' })).toBeEnabled();
});

test('file upload is preserved and non-image drops never send a request', async () => {
  (api.post as jest.Mock).mockResolvedValue({ data: { ok: true, url: 'https://res.cloudinary.com/test/file.jpg' } });
  render(<Field />);
  const fileInput = screen.getByLabelText('Choose image');
  fireEvent.change(fileInput, { target: { files: [new File(['document'], 'a.txt', { type: 'text/plain' })] } });
  expect(api.post).not.toHaveBeenCalled();
  fireEvent.change(fileInput, { target: { files: [new File(['image'], 'a.jpg', { type: 'image/jpeg' })] } });
  await waitFor(() => expect(screen.getByLabelText('Image URL')).toHaveValue('https://res.cloudinary.com/test/file.jpg'));
  expect(api.post).toHaveBeenCalledWith('/api/upload/image', expect.any(FormData), expect.anything());
});

test('closing a form aborts an upload and prevents a late response from changing the draft', async () => {
  let finish!: (result: unknown) => void;
  (api.post as jest.Mock).mockImplementation(() => new Promise(resolve => { finish = resolve; }));
  const change = jest.fn();
  const { unmount } = render(<ImageField id="image" value="https://example.com/image.jpg" onChange={change} onBusy={jest.fn()} disabled={false} />);
  fireEvent.click(screen.getByRole('button', { name: 'Upload link' }));
  const signal = (api.post as jest.Mock).mock.calls[0][2].signal;
  unmount(); expect(signal.aborted).toBe(true);
  await act(async () => { finish({ data: { ok: true, url: 'https://res.cloudinary.com/test/late.jpg' } }); });
  expect(change).not.toHaveBeenCalled();
});
