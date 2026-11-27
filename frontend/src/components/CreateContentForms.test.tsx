import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { ArtworkModal, PeriodModal } from './CreateContentForms';

test('era creation requires a full chronological range and never silently swaps years', () => {
  const submit = jest.fn();
  render(<PeriodModal kind="era" onClose={jest.fn()} onSubmit={submit} />);
  expect(screen.queryByRole('button', { name: 'Cancel' })).toBeNull();
  fireEvent.change(screen.getByLabelText('Era name'), { target: { value: '  Renaissance  ' } });
  fireEvent.change(screen.getByLabelText('Start year'), { target: { value: '1400' } });
  expect(screen.getByRole('button', { name: 'Add' })).toBeDisabled();
  fireEvent.change(screen.getByLabelText('End year'), { target: { value: '1300' } });
  expect(screen.getByRole('alert')).toHaveTextContent('End year must not be earlier than start year');
  expect(screen.getByRole('button', { name: 'Add' })).toBeDisabled();
  fireEvent.change(screen.getByLabelText('End year'), { target: { value: '1600' } });
  fireEvent.click(screen.getByRole('button', { name: 'Add' }));
  expect(submit).toHaveBeenCalledWith(expect.objectContaining({ name: 'Renaissance', kind: 'era', startYear: 1400, endYear: 1600 }));
});

test('events can be single-year nodes or date ranges, including BC years', () => {
  const submit = jest.fn();
  render(<PeriodModal kind="event" onClose={jest.fn()} onSubmit={submit} />);
  expect(screen.queryByRole('button', { name: 'Cancel' })).toBeNull();
  fireEvent.change(screen.getByLabelText('Event name'), { target: { value: 'Event' } });
  fireEvent.change(screen.getByLabelText('Year'), { target: { value: '-500' } });
  fireEvent.click(screen.getByRole('button', { name: 'Add' }));
  expect(submit).toHaveBeenLastCalledWith(expect.objectContaining({ kind: 'event', startYear: -500, endYear: -500 }));
  fireEvent.click(screen.getByRole('radio', { name: 'Date range' }));
  expect(screen.getByRole('button', { name: 'Add' })).toBeDisabled();
  fireEvent.change(screen.getByLabelText('End year'), { target: { value: '-400' } });
  fireEvent.click(screen.getByRole('button', { name: 'Add' }));
  expect(submit).toHaveBeenLastCalledWith(expect.objectContaining({ kind: 'event', startYear: -500, endYear: -400 }));
});

test('saving blocks accidental dialog closure and artwork drafts can submit with Enter', () => {
  const close = jest.fn(), submit = jest.fn();
  const { rerender } = render(<ArtworkModal periods={[]} onClose={close} onSubmit={submit} saving />);
  fireEvent.keyDown(window, { key: 'Escape' });
  expect(close).not.toHaveBeenCalled();
  expect(screen.getByRole('button', { name: 'Close' })).toBeDisabled();
  rerender(<ArtworkModal periods={[]} onClose={close} onSubmit={submit} />);
  fireEvent.change(screen.getByLabelText('Title'), { target: { value: ' Piece ' } });
  fireEvent.change(screen.getByLabelText('Artist'), { target: { value: 'Artist' } });
  fireEvent.change(screen.getByLabelText('Year'), { target: { value: '1500' } });
  fireEvent.submit(screen.getByLabelText('Title').closest('form')!);
  expect(submit).toHaveBeenCalledTimes(1);
  expect(submit).toHaveBeenCalledWith(expect.objectContaining({ title: 'Piece', year: 1500 }));
});

test.each(['artwork', 'era', 'event'] as const)('new %s records include editable reference links', kind => {
  const submit = jest.fn();
  if (kind === 'artwork') {
    render(<ArtworkModal periods={[]} onClose={jest.fn()} onSubmit={submit} />);
    fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Art' } });
    fireEvent.change(screen.getByLabelText('Artist'), { target: { value: 'Artist' } });
    fireEvent.change(screen.getByLabelText('Year'), { target: { value: '1500' } });
  } else {
    render(<PeriodModal kind={kind} onClose={jest.fn()} onSubmit={submit} />);
    fireEvent.change(screen.getByLabelText(kind === 'era' ? 'Era name' : 'Event name'), { target: { value: 'Period' } });
    fireEvent.change(screen.getByLabelText(kind === 'era' ? 'Start year' : 'Year'), { target: { value: '1500' } });
    if (kind === 'era') fireEvent.change(screen.getByLabelText('End year'), { target: { value: '1600' } });
  }
  fireEvent.click(screen.getByRole('button', { name: 'Add link' }));
  expect(screen.getByRole('button', { name: 'Add' })).toBeDisabled();
  fireEvent.change(screen.getByLabelText('Reference title 1'), { target: { value: 'Wikipedia' } });
  fireEvent.change(screen.getByLabelText('Reference URL 1'), { target: { value: 'https://en.wikipedia.org/wiki/Art' } });
  fireEvent.click(screen.getByRole('button', { name: 'Add' }));
  expect(submit).toHaveBeenCalledWith(expect.objectContaining({ references: [{ label: 'Wikipedia', url: 'https://en.wikipedia.org/wiki/Art' }] }));
});
