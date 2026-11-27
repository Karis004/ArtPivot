import React, { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import './FormDialog.css';

interface Props { title: string; children: React.ReactNode; footer: React.ReactNode; onClose: () => void; busy?: boolean; wide?: boolean; }
export default function FormDialog({ title, children, footer, onClose, busy = false, wide = false }: Props) {
  const id = useId();
  const panel = useRef<HTMLDivElement>(null);
  const current = useRef({ onClose, busy });
  current.current = { onClose, busy };
  useEffect(() => {
    const focus = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    (panel.current?.querySelector<HTMLElement>('input:not([type="file"]), textarea, select') || panel.current?.querySelector<HTMLElement>('button'))?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); if (!current.current.busy) current.current.onClose(); }
      if (event.key !== 'Tab') return;
      const controls = Array.from(panel.current?.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled):not([hidden]), textarea:not(:disabled), select:not(:disabled), a[href]') || []).filter(element => getComputedStyle(element).display !== 'none');
      const first = controls[0], last = controls[controls.length - 1];
      if (first && (event.shiftKey ? document.activeElement === first : document.activeElement === last)) { event.preventDefault(); (event.shiftKey ? last : first).focus(); }
    };
    window.addEventListener('keydown', onKey, true);
    return () => { window.removeEventListener('keydown', onKey, true); document.body.style.overflow = overflow; focus?.focus(); };
  }, []);
  return createPortal(<div className="form-dialog-overlay" onClick={event => { if (event.target === event.currentTarget && !busy) onClose(); }}>
    <div ref={panel} className={`form-dialog${wide ? ' form-dialog-wide' : ''}`} role="dialog" aria-modal="true" aria-labelledby={id} aria-busy={busy}>
      <header className="form-dialog-heading"><div><h2 id={id}>{title}</h2></div><button type="button" className="form-dialog-close" aria-label="Close" disabled={busy} onClick={onClose}>×</button></header>
      <div className="form-dialog-body">{children}</div>
      <footer className="form-dialog-footer">{footer}</footer>
    </div>
  </div>, document.body);
}
