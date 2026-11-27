import React, { useEffect, useRef, useState } from 'react';
import './HeaderMenu.css';

interface Props { onArtwork: () => void; onEra: () => void; onEvent: () => void; onImport: () => void; onSettings: () => void; }
export default function HeaderMenu(props: Props) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    menu.current?.querySelector<HTMLButtonElement>('button')?.focus();
    const key = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.preventDefault(); setOpen(false); trigger.current?.focus(); }
      if (event.key === 'Tab') setOpen(false);
      if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
        event.preventDefault();
        const items = Array.from(menu.current?.querySelectorAll<HTMLButtonElement>('button') || []);
        const index = items.indexOf(document.activeElement as HTMLButtonElement);
        const next = event.key === 'Home' ? 0 : event.key === 'End' ? items.length - 1 : (index + (event.key === 'ArrowUp' ? -1 : 1) + items.length) % items.length;
        items[next]?.focus();
      }
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [open]);
  const item = (name: string, action: () => void) => <button type="button" role="menuitem" aria-label={name} className="menu-item" onClick={() => { setOpen(false); trigger.current?.focus(); action(); }}><span>{name}</span></button>;
  return <div className="menu-container">
    <button ref={trigger} className="menu-btn" aria-label="Open menu" aria-haspopup="menu" aria-expanded={open} onKeyDown={event => { if (!open && event.key === 'ArrowDown') { event.preventDefault(); setOpen(true); } }} onClick={() => setOpen(value => !value)}><span className="menu-icon-bar" /><span className="menu-icon-bar" /><span className="menu-icon-bar" /></button>
    {open && <><div className="menu-backdrop" onClick={() => { setOpen(false); trigger.current?.focus(); }} />
      <div ref={menu} className="menu-dropdown" role="menu" aria-label="Menu">
        {item('Add artwork', props.onArtwork)}
        {item('Add era', props.onEra)}
        {item('Add event', props.onEvent)}
        <div className="menu-divider" role="separator" />
        {item('AI import', props.onImport)}
        {item('AI settings', props.onSettings)}
      </div></>}
  </div>;
}
