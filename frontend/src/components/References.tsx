import React from 'react';
import { ReferenceLink } from '../types/timeline';
import { safeReferenceUrl } from '../utils/references';
import './References.css';

export function References({ items = [] }: { items?: ReferenceLink[] }) {
  const links = items.map(item => ({ ...item, href: safeReferenceUrl(item.url) })).filter(item => item.href);
  if (!links.length) return null;
  return <section className="references" aria-label="References">
    <h3>References</h3>
    <ul>{links.map((item, index) => <li key={index}><a href={item.href!} target="_blank" rel="noopener noreferrer" title={item.url}>{item.label.trim() || new URL(item.href!).hostname}<span aria-hidden="true">↗</span></a></li>)}</ul>
  </section>;
}

export function ReferenceEditor({ items, onChange, disabled = false }: { items: ReferenceLink[]; onChange: (items: ReferenceLink[]) => void; disabled?: boolean }) {
  const update = (index: number, next: Partial<ReferenceLink>) => onChange(items.map((item, i) => i === index ? { ...item, ...next } : item));
  return <section className="references reference-editor" aria-label="References">
    <div className="references-heading"><h3>References</h3><button type="button" className="reference-add" disabled={disabled || items.length >= 30} onClick={() => onChange([...items, { label: '', url: '' }])}>Add link</button></div>
    {items.map((item, index) => <div className="reference-editor-row" key={index}>
      <input aria-label={`Reference title ${index + 1}`} value={item.label} maxLength={160} disabled={disabled} placeholder="Title" onChange={event => update(index, { label: event.target.value })} />
      <input aria-label={`Reference URL ${index + 1}`} type="url" required value={item.url} maxLength={4096} disabled={disabled} placeholder="https://…" onChange={event => update(index, { url: event.target.value })} />
      <button type="button" className="reference-remove" aria-label={`Remove reference ${index + 1}`} disabled={disabled} onClick={() => onChange(items.filter((_, i) => i !== index))}>×</button>
    </div>)}
    {items.some(item => item.url && !safeReferenceUrl(item.url)) && <p role="alert" className="form-error">Enter a valid HTTP or HTTPS URL.</p>}
  </section>;
}
