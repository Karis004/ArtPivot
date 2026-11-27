import React, { useEffect, useRef, useState } from 'react';
import { api, getErrorMessage } from '../services/api';
import './ImageField.css';

interface Props { id: string; value: string; onChange: (value: string) => void; onBusy: (busy: boolean) => void; disabled: boolean; showRemove?: boolean; }
const validLink = (value: string) => { try { return ['http:', 'https:'].includes(new URL(value.trim()).protocol); } catch { return false; } };

export default function ImageField({ id, value, onChange, onBusy, disabled, showRemove = false }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const lock = useRef(false);
  const request = useRef<AbortController | null>(null);
  const [uploading, setUploading] = useState<'file' | 'link' | null>(null);
  const [error, setError] = useState('');
  const [complete, setComplete] = useState(false);
  useEffect(() => () => request.current?.abort(), []);
  const upload = async (kind: 'file' | 'link', file?: File) => {
    if (lock.current || disabled || (kind === 'file' && !file)) return;
    if (kind === 'file' && file && (!file.type.startsWith('image/') || file.size > 20 * 1024 * 1024)) { setError('Choose an image under 20 MB.'); return; }
    if (kind === 'link' && !validLink(value)) { setError('Enter an HTTP or HTTPS image URL.'); return; }
    const controller = new AbortController(); request.current = controller;
    lock.current = true; setUploading(kind); onBusy(true); setError(''); setComplete(false);
    try {
      const form = new FormData(); if (file) form.append('file', file);
      const result = await api.post(kind === 'link' ? '/api/upload/image-url' : '/api/upload/image', kind === 'link' ? { url: value.trim() } : form, { timeout: 60000, maxBodyLength: 20 * 1024 * 1024, signal: controller.signal });
      if (controller.signal.aborted) return;
      if (!result.data?.ok || !result.data?.url) throw new Error('Upload failed. Please retry.');
      onChange(result.data.url); setComplete(true);
    } catch (err) { if (!controller.signal.aborted) setError(getErrorMessage(err)); }
    finally { lock.current = false; setUploading(null); onBusy(false); if (input.current) input.current.value = ''; }
  };
  const change = (next: string) => { setError(''); setComplete(false); onChange(next); };
  const busy = disabled || !!uploading;
  return <div className="form-row image-field" onDragOver={event => { event.preventDefault(); event.stopPropagation(); }} onDrop={event => { event.preventDefault(); event.stopPropagation(); void upload('file', event.dataTransfer.files[0]); }} aria-busy={!!uploading}>
    <label htmlFor={id}>Image URL</label>
    <input id={id} type="url" value={value} placeholder="https://…" disabled={busy} onChange={event => change(event.target.value)} aria-describedby={error || complete ? `${id}-status` : undefined} />
    <input ref={input} type="file" accept="image/*" hidden aria-label="Choose image" disabled={busy} onChange={event => void upload('file', event.target.files?.[0])} />
    <div className="image-field-actions">
      <button type="button" className="btn" disabled={busy} onClick={() => input.current?.click()}>{uploading === 'file' ? 'Uploading…' : 'Upload image'}</button>
      <button type="button" className="btn" disabled={busy || !validLink(value)} onClick={() => void upload('link')}>{uploading === 'link' ? 'Uploading…' : 'Upload link'}</button>
      {showRemove && value && <button type="button" className="btn" disabled={busy} onClick={() => change('')}>Remove image</button>}
    </div>
    {error && <p id={`${id}-status`} className="form-error" role="alert">{error}</p>}
    {complete && <p id={`${id}-status`} className="form-status" role="status">Uploaded</p>}
  </div>;
}
