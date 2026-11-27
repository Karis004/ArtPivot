import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import HeaderMenu from './HeaderMenu';

test('keyboard navigation, Escape, and selecting a creation entry work without a legacy switch', () => {
  const event = jest.fn();
  render(<HeaderMenu onArtwork={jest.fn()} onEra={jest.fn()} onEvent={event} onImport={jest.fn()} onSettings={jest.fn()} />);
  const trigger = screen.getByRole('button', { name: 'Open menu' });
  fireEvent.keyDown(trigger, { key: 'ArrowDown' });
  expect(screen.getByRole('menu').querySelector('small')).toBeNull();
  expect(screen.getByRole('menuitem', { name: 'Add artwork' })).toHaveFocus();
  fireEvent.keyDown(window, { key: 'ArrowDown' });
  expect(screen.getByRole('menuitem', { name: 'Add era' })).toHaveFocus();
  fireEvent.keyDown(window, { key: 'Escape' });
  expect(screen.queryByRole('menu')).toBeNull();
  expect(trigger).toHaveFocus();
  fireEvent.click(trigger);
  fireEvent.click(screen.getByRole('menuitem', { name: 'Add event' }));
  expect(event).toHaveBeenCalledTimes(1);
  expect(screen.queryByRole('menu')).toBeNull();
});
