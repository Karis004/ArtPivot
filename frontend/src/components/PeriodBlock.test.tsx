import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import PeriodBlock from './PeriodBlock';
import { ArtPeriod } from '../types/timeline';

const period: ArtPeriod = { id: 'realism', name: 'The Realism', startYear: 1840, endYear: 1880, color: '#1e6bd6', description: '', imageUrl: '' };

test.each([
  ['Realism', 1840, 1880],
  ['Intentionality', 1900, 1914],
  ['World War I', 1917, 1918],
  ['Einstein', 1905, 1905]
])('%s keeps both bracket endpoints at their actual years', (_name, startYear, endYear) => {
  const percent = (year: number) => (year + 3609) / 5680 * 100;
  const start = percent(startYear);
  const end = percent(endYear);
  const { container } = render(<PeriodBlock period={{ ...period, startYear, endYear }} startPercent={start} endPercent={end} formatYear={String} />);
  const bracket = container.querySelector<HTMLElement>('.period-block')!;
  expect(parseFloat(bracket.style.top)).toBeCloseTo(start, 8);
  expect(parseFloat(bracket.style.top) + parseFloat(bracket.style.height)).toBeCloseTo(end, 8);
});

test('moving a crowded label never changes the bracket coordinates', () => {
  const { container } = render(<PeriodBlock period={period} startPercent={90} endPercent={90.1} labelOffset={45} formatYear={String} />);
  const bracket = container.querySelector<HTMLElement>('.period-block')!;
  expect(parseFloat(bracket.style.top)).toBe(90);
  expect(parseFloat(bracket.style.height)).toBeCloseTo(0.1);
  expect(container.querySelector<HTMLElement>('.period-mini-card')!.style.top).toBe('calc(50% + 45px)');
});

test('an instant event has one marker and no duration or classic bracket', () => {
  const onClick = jest.fn();
  const instant = { ...period, name: 'Einstein', startYear: 1905, endYear: 1905 };
  const { container } = render(<PeriodBlock period={instant} startPercent={95} endPercent={95} formatYear={String} appearance="event" showYears onClick={onClick} />);
  expect(container.querySelectorAll('.event-node')).toHaveLength(1);
  expect(container.querySelector('.event-range')).toBeNull();
  expect(container.querySelector('.period-content')).toBeNull();
  expect(screen.getByRole('button', { name: 'Einstein 1905' })).toBeVisible();
  fireEvent.click(screen.getByText('Einstein'));
  expect(onClick).toHaveBeenCalledWith(instant);
});

test('a duration keeps its actual range when its text moves to avoid another event', () => {
  const { container } = render(<PeriodBlock period={period} startPercent={90} endPercent={90.1} labelOffset={45} formatYear={String} appearance="event" showYears />);
  const block = container.querySelector<HTMLElement>('.event-block')!;
  expect(parseFloat(block.style.top)).toBe(90);
  expect(parseFloat(block.style.height)).toBeCloseTo(0.1);
  expect(container.querySelectorAll('.event-range')).toHaveLength(1);
  expect(container.querySelector('.event-node')).toBeNull();
  expect(container.querySelector('.period-content')).toBeNull();
});
