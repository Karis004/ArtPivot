import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import ArtworksSidebar from './ArtworksSidebar';
import { Artwork } from '../types/timeline';

const art = (id: string, year: number): Artwork => ({ id, title: id, artist: 'Artist', year, periodId: '', imageUrl: '', description: '' });
const formatYear = (year: number) => year < 0 ? `${-year} BC` : `${year || 1} AD`;
test('a layout update preserves image nodes, group height, time position, and artwork selection', () => {
  const onSelectArtwork = jest.fn();
  const artworks = [art('A', 1863), art('B', 1872)];
  const props = { periods: [], artworks, yearToPercent: (year: number) => year / 20, formatYear, onSelectArtwork };
  const { container, rerender } = render(<ArtworksSidebar {...props} />);
  const bucket = container.querySelector<HTMLElement>('.artwork-bucket')!;
  const originalTop = bucket.style.top;
  const row = container.querySelector<HTMLElement>('.artwork-bucket-row')!;
  const originalHeight = row.style.height;
  const originalImage = screen.getByRole('button', { name: 'B · 1872 AD' });
  rerender(<ArtworksSidebar {...props} selectedArtworkId="B" />);
  const stacked = container.querySelector<HTMLElement>('.artwork-bucket-row')!;
  expect(stacked).toHaveClass('artwork-bucket-row--stacked');
  expect(stacked.style.height).toBe(originalHeight);
  expect(bucket.style.top).toBe(originalTop);
  expect(screen.getByRole('button', { name: 'B · 1872 AD' })).toBe(originalImage);
  expect(screen.getByText('(1863–1872 AD)')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'B · 1872 AD' }));
  expect(onSelectArtwork).toHaveBeenCalledWith(artworks[1], undefined);
});

test('same-year works have one date and BC ranges retain their era', () => {
  render(<ArtworksSidebar periods={[]} artworks={[art('A', 1500), art('B', 1500), art('C', -509), art('D', -500)]} yearToPercent={year => (year + 1000) / 40} formatYear={formatYear} />);
  expect(document.querySelectorAll('.artwork-bucket-label')).toHaveLength(2);
  expect(screen.getByText('(1500 AD)', { selector: '.artwork-bucket-label' })).toBeVisible();
  expect(screen.getByText('(509–500 BC)')).toBeVisible();
});

test('zooming splits close years into separate rows and zooming back groups them again', () => {
  const artworks = [art('A', 1863), art('B', 1872), art('C', 1872)];
  const props = { periods: [], artworks, yearToPercent: (year: number) => (year + 3600) / 5700 * 100, formatYear };
  const { container, rerender } = render(<ArtworksSidebar {...props} layoutHeight={22500} />);
  expect(container.querySelectorAll('.artwork-bucket')).toHaveLength(1);
  rerender(<ArtworksSidebar {...props} layoutHeight={180000} />);
  expect(container.querySelectorAll('.artwork-bucket')).toHaveLength(2);
  expect(screen.getByText('(1863 AD)', { selector: '.artwork-bucket-label' })).toBeVisible();
  expect(screen.getByText('(1872 AD)', { selector: '.artwork-bucket-label' })).toBeVisible();
  expect(screen.getAllByRole('button')).toHaveLength(3);
  rerender(<ArtworksSidebar {...props} layoutHeight={22500} />);
  expect(container.querySelectorAll('.artwork-bucket')).toHaveLength(1);
});
