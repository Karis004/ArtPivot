import React from 'react';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import DetailModal, { DetailState } from './DetailModal';
import { Artwork } from '../types/timeline';
import { api } from '../services/api';
jest.mock('../services/api', () => ({ ...jest.requireActual('../services/api'), api: { post: jest.fn(), put: jest.fn() } }));
beforeEach(() => jest.clearAllMocks());

const artwork: Artwork = { id: 'a', title: 'Portrait', artist: 'Artist', year: 1500, imageUrl: '/portrait.jpg', description: 'Description', periodId: '' };
const detail: DetailState = { type: 'artwork', artwork };

test('closing the enlarged image by Escape or backdrop preserves the detail dialog', () => {
  const onClose = jest.fn();
  render(<DetailModal open detail={detail} onClose={onClose} formatYear={String} />);
  const imageButton = screen.getByRole('button', { name: 'View image: Portrait' });
  userEvent.click(imageButton);
  expect(screen.getByRole('dialog', { name: 'Full image' })).toBeVisible();
  fireEvent.keyDown(window, { key: 'Escape' });
  expect(screen.queryByRole('dialog', { name: 'Full image' })).toBeNull();
  expect(onClose).not.toHaveBeenCalled();
  expect(imageButton).toHaveFocus();
  userEvent.click(imageButton);
  fireEvent.click(screen.getByRole('dialog', { name: 'Full image' }));
  expect(screen.getByRole('dialog', { name: 'Details' })).toBeVisible();
  expect(onClose).not.toHaveBeenCalled();
  fireEvent.keyDown(window, { key: 'Escape' });
  expect(onClose).toHaveBeenCalledTimes(1);
});

test('the image layer is independent and a repeated backdrop click cannot dismiss details', () => {
  const onClose = jest.fn();
  render(<DetailModal open detail={detail} onClose={onClose} formatYear={String} />);
  const imageButton = screen.getByRole('button', { name: 'View image: Portrait' });
  userEvent.click(imageButton);
  const viewer = screen.getByRole('dialog', { name: 'Full image' });
  expect(viewer.parentElement).toBe(document.body);
  expect(document.querySelector('.detail-overlay')).toHaveAttribute('aria-hidden', 'true');
  userEvent.click(viewer);
  const overlay = document.querySelector('.detail-overlay')!;
  fireEvent.click(overlay, { detail: 2 });
  expect(onClose).not.toHaveBeenCalled();
  expect(screen.getByRole('dialog', { name: 'Details' })).toBeVisible();
  expect(imageButton).toHaveFocus();
  expect(document.body.style.overflow).toBe('hidden');
  // A new, intentional click on the detail backdrop still closes the details.
  fireEvent.pointerDown(overlay);
  fireEvent.click(overlay, { detail: 1 });
  expect(onClose).toHaveBeenCalledTimes(1);
});

test('closing the image by its button or a held Escape keeps the current detail and editor draft', () => {
  const onClose = jest.fn();
  render(<DetailModal open startInEdit detail={detail} onClose={onClose} formatYear={String} />);
  fireEvent.change(screen.getByLabelText('Notes'), { target: { value: 'Unsaved notes' } });
  userEvent.click(screen.getByRole('button', { name: 'View image: Portrait' }));
  userEvent.click(screen.getByRole('button', { name: 'Close image' }));
  expect(screen.getByLabelText('Notes')).toHaveValue('Unsaved notes');
  userEvent.click(screen.getByRole('button', { name: 'View image: Portrait' }));
  fireEvent.keyDown(window, { key: 'Escape' });
  fireEvent.keyDown(window, { key: 'Escape', repeat: true });
  expect(onClose).not.toHaveBeenCalled();
  expect(screen.getByLabelText('Notes')).toHaveValue('Unsaved notes');
  expect(screen.getByRole('dialog', { name: 'Details' })).toBeVisible();
});

test('keyboard focus stays in the dialog and page scrolling resumes when it closes', () => {
  const opener = document.createElement('button');
  document.body.appendChild(opener);
  opener.focus();
  const { unmount } = render(<DetailModal open detail={detail} onClose={jest.fn()} formatYear={String} />);
  const close = screen.getByRole('button', { name: 'Close details' });
  expect(close).toHaveFocus();
  expect(document.body.style.overflow).toBe('hidden');
  fireEvent.keyDown(window, { key: 'Tab', shiftKey: true });
  expect(screen.getByRole('button', { name: 'Delete' })).toHaveFocus();
  fireEvent.keyDown(window, { key: 'Tab' });
  expect(close).toHaveFocus();
  unmount();
  expect(document.body.style.overflow).toBe('');
  expect(opener).toHaveFocus();
  opener.remove();
});

test('broken images show a quiet fallback and a different artwork can load normally', () => {
  const props = { open: true, onClose: jest.fn(), formatYear: String };
  const { rerender } = render(<DetailModal {...props} detail={detail} />);
  fireEvent.error(screen.getByRole('img', { name: 'Portrait' }));
  expect(screen.getByText('No Image')).toBeVisible();
  expect(screen.queryByRole('button', { name: 'View image: Portrait' })).toBeNull();
  rerender(<DetailModal {...props} detail={{ type: 'artwork', artwork: { ...artwork, id: 'b', title: 'Landscape', imageUrl: '/landscape.jpg', description: 'Long text. '.repeat(200) } }} />);
  expect(screen.getByRole('img', { name: 'Landscape' })).toHaveAttribute('src', '/landscape.jpg');
  expect(screen.getByRole('heading', { name: 'Landscape' })).toBeVisible();
});

test('period cover images use the same separate image viewer', () => {
  const period: DetailState = { type: 'period', period: { id: 'p', name: 'Era', startYear: 1400, endYear: 1600, color: '#f00', description: '', imageUrl: '/era.jpg' } };
  render(<DetailModal open detail={period} onClose={jest.fn()} formatYear={String} />);
  fireEvent.click(screen.getByRole('button', { name: 'View image: Era' }));
  const preview = screen.getByRole('dialog', { name: 'Full image' });
  expect(within(preview).getByRole('img', { name: 'Era' })).toHaveAttribute('src', '/era.jpg');
});

test('English interface keeps Chinese Markdown notes unchanged', () => {
  render(<DetailModal open detail={{ type: 'artwork', artwork: { ...artwork, description: '## 我的笔记\n\n保持中文 **重要**' } }} onClose={jest.fn()} formatYear={String} />);
  expect(screen.getByRole('heading', { name: '我的笔记' })).toBeVisible();
  expect(screen.getByText('重要')).toBeVisible();
  expect(screen.getByRole('button', { name: 'Close details' })).toBeVisible();
});

test.each(['artwork', 'period'] as const)('link uploads in the %s editor block saving and preserve notes edited during upload', async type => {
  let finish!: (result: unknown) => void;
  (api.post as jest.Mock).mockImplementation(() => new Promise(resolve => { finish = resolve; }));
  (api.put as jest.Mock).mockResolvedValue({ data: { ok: true } });
  const selected: DetailState = type === 'artwork' ? detail : { type: 'period', period: { id: 'p', name: 'Era', startYear: 1400, endYear: 1600, color: '#111111', description: 'Old notes', imageUrl: '' } };
  const { container } = render(<DetailModal open startInEdit detail={selected} onClose={jest.fn()} formatYear={String} />);
  const input = screen.getByLabelText('Image URL');
  fireEvent.change(input, { target: { value: 'https://images.example.com/source.jpg' } });
  fireEvent.click(screen.getByRole('button', { name: 'Upload link' }));
  expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
  fireEvent.change(container.querySelector('textarea')!, { target: { value: '上传时修改的笔记' } });
  await act(async () => { finish({ data: { ok: true, url: 'https://res.cloudinary.com/test/imported.jpg' } }); });
  expect(input).toHaveValue('https://res.cloudinary.com/test/imported.jpg');
  expect(container.querySelector('textarea')).toHaveValue('上传时修改的笔记');
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));
  await waitFor(() => expect(api.put).toHaveBeenCalledWith(type === 'artwork' ? '/api/artworks/a' : '/api/periods/p', expect.objectContaining({ imageUrl: 'https://res.cloudinary.com/test/imported.jpg', description: '上传时修改的笔记' })));
});
