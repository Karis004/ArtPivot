export interface PeriodLabel {
  id: string;
  center: number;
  height: number;
}

/** Move labels only, keeping every chronological anchor and bracket unchanged.
 * Isotonic regression minimizes total squared movement while preserving order
 * and reserving each measured label's height plus a small hover-safe gap.
 */
export function positionPeriodLabels(labels: PeriodLabel[], containerHeight: number, gap = 12): Map<string, number> {
  const sorted = [...labels].sort((a, b) => a.center - b.center || a.id.localeCompare(b.id));
  const offsets: number[] = [];
  let totalHeight = 0;
  const groups: { start: number; end: number; sum: number; count: number }[] = [];
  sorted.forEach((label, index) => {
    offsets.push(totalHeight);
    totalHeight += label.height + (index < sorted.length - 1 ? gap : 0);
    groups.push({ start: index, end: index, sum: label.center - label.height / 2 - offsets[index], count: 1 });
    while (groups.length > 1) {
      const right = groups[groups.length - 1];
      const left = groups[groups.length - 2];
      if (left.sum / left.count <= right.sum / right.count) break;
      left.end = right.end;
      left.sum += right.sum;
      left.count += right.count;
      groups.pop();
    }
  });
  const result = new Map<string, number>();
  groups.forEach(group => {
    const origin = Math.max(0, Math.min(Math.max(0, containerHeight - totalHeight), group.sum / group.count));
    for (let index = group.start; index <= group.end; index++) {
      const label = sorted[index];
      result.set(label.id, origin + offsets[index] + label.height / 2);
    }
  });
  return result;
}
