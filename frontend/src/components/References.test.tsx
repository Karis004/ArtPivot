import React from 'react';
import { render, screen } from '@testing-library/react';
import { References } from './References';

test('reference links open separately, show a title or hostname, and ignore unsafe URLs', () => {
  render(<References items={[{ label: 'Wikipedia', url: 'https://en.wikipedia.org/wiki/Art' }, { label: '', url: 'https://example.com/sketch' }, { label: 'Unsafe', url: 'javascript:alert(1)' }]} />);
  const link = screen.getByRole('link', { name: 'Wikipedia' });
  expect(link).toHaveAttribute('target', '_blank'); expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  expect(screen.getByRole('link', { name: 'example.com' })).toHaveAttribute('href', 'https://example.com/sketch');
  expect(screen.queryByRole('link', { name: 'Unsafe' })).toBeNull();
});

test('items without references have no extra section or empty heading', () => {
  render(<References />); expect(screen.queryByRole('region', { name: 'References' })).toBeNull();
});
