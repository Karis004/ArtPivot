import { PeriodLabel, positionPeriodLabels } from './periodLabels';

test('isolated cards stay at their original midpoint', () => {
  const labels = [{ id: 'a', center: 100, height: 60 }, { id: 'b', center: 300, height: 80 }];
  expect(Array.from(positionPeriodLabels(labels, 500).values())).toEqual([100, 300]);
});

test('dense modern labels stay in order, readable and inside the timeline', () => {
  const labels: PeriodLabel[] = [
    { id: 'realism', center: 850, height: 40 },
    { id: 'intentionality', center: 900, height: 72 },
    { id: 'einstein', center: 902, height: 40 },
    { id: 'war', center: 910, height: 40 }
  ];
  const centers = positionPeriodLabels(labels, 1000);
  labels.forEach((label, index) => {
    const top = centers.get(label.id)! - label.height / 2;
    expect(top).toBeGreaterThanOrEqual(0);
    expect(top + label.height).toBeLessThanOrEqual(1000);
    if (index) {
      const previous = labels[index - 1];
      expect(top).toBeGreaterThanOrEqual(centers.get(previous.id)! + previous.height / 2 + 12 - 0.001);
    }
  });
  expect(labels[1].center).toBe(900);
});

test('same-year cards remain individually visible and empty input is safe', () => {
  expect(positionPeriodLabels([], 100)).toEqual(new Map());
  const centers = positionPeriodLabels([{ id: 'a', center: 100, height: 40 }, { id: 'b', center: 100, height: 40 }], 300);
  expect(centers.get('b')! - centers.get('a')!).toBe(52);
});
