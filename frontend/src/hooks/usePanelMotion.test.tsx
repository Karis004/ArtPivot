import React, { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { usePanelMotion } from './usePanelMotion';

test('opening and closing use one translation per element and cancel the previous animation', () => {
  const cancel = jest.fn();
  const animate = jest.fn(() => ({ cancel }));
  const previous = HTMLElement.prototype.animate;
  HTMLElement.prototype.animate = animate as unknown as typeof HTMLElement.prototype.animate;
  const rect = jest.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function(this: HTMLElement) {
    return { left: parseFloat(this.style.left) || 0, right: 500, top: 52, bottom: 600, width: 20, height: 548, x: 0, y: 52, toJSON() {} };
  });
  function Harness() {
    const [open, setOpen] = useState(false);
    const motion = usePanelMotion(open);
    return <main ref={motion.mainRef}><div className="timeline-axis" style={{ left: open ? 200 : 400 }} /><button onClick={() => { motion.capture(); setOpen(value => !value); }}>toggle</button></main>;
  }
  const { unmount } = render(<Harness />);
  fireEvent.click(screen.getByText('toggle'));
  expect(animate).toHaveBeenCalledTimes(1);
  expect(animate).toHaveBeenLastCalledWith([{ translate: '200px 0' }, { translate: '0 0' }], expect.objectContaining({ duration: 240 }));
  fireEvent.click(screen.getByText('toggle'));
  expect(cancel).toHaveBeenCalled();
  expect(animate).toHaveBeenCalledTimes(2);
  expect(animate).toHaveBeenLastCalledWith([{ translate: '-200px 0' }, { translate: '0 0' }], expect.anything());
  unmount();
  rect.mockRestore();
  HTMLElement.prototype.animate = previous;
});
