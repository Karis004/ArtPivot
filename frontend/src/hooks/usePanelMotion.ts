import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';

/** Lay out the final sidebar width once, then animate only translations.
 * Padding animation otherwise relays out every card and observer each frame. */
export function usePanelMotion(open: boolean) {
  const mainRef = useRef<HTMLElement>(null);
  const before = useRef(new Map<HTMLElement, number>());
  const animations = useRef<Animation[]>([]);
  const [settling, setSettling] = useState(false);
  const capture = useCallback(() => {
    before.current.clear();
    mainRef.current?.querySelectorAll<HTMLElement>('.era-rail, .periods-container, .timeline-axis, .artwork-card-inline, .artwork-bucket-label').forEach(element => {
      const rect = element.getBoundingClientRect();
      if (rect.bottom >= -200 && rect.top <= window.innerHeight + 200) before.current.set(element, rect.left);
    });
  }, []);
  useLayoutEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    if (!open && before.current.size) {
      setSettling(true);
      timer = setTimeout(() => setSettling(false), 240);
    } else setSettling(false);
    animations.current.forEach(animation => animation.cancel());
    animations.current = [];
    if (!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      before.current.forEach((left, element) => {
        const delta = left - element.getBoundingClientRect().left;
        if (element.isConnected && Math.abs(delta) > .5 && typeof element.animate === 'function') {
          animations.current.push(element.animate([{ translate: `${delta}px 0` }, { translate: '0 0' }], { duration: 240, easing: 'cubic-bezier(.2,.7,.2,1)' }));
        }
      });
    }
    before.current.clear();
    return () => clearTimeout(timer);
  }, [open]);
  useEffect(() => () => animations.current.forEach(animation => animation.cancel()), []);
  return { mainRef, capture, settling };
}
