import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { api as axios, getErrorMessage } from '../services/api';
import { ArtPeriod, Artwork, PeriodKind } from '../types/timeline';
import { getPeriodKind } from '../utils/periodKinds';
import { markdownToHtml } from '../utils/markdown';
import DetailMetadata from './DetailMetadata';
import ImageField from './ImageField';
import { References, ReferenceEditor } from './References';
import { validReferences } from '../utils/references';

type DetailState =
  | { type: 'artwork'; artwork: Artwork; period?: ArtPeriod }
  | { type: 'period'; period: ArtPeriod };

interface Props {
  open: boolean;
  detail?: DetailState;
  periods?: ArtPeriod[];
  onClose: () => void;
  formatYear: (y: number) => string;
  onUpdateArtwork?: (a: Artwork) => void;
  onUpdatePeriod?: (p: ArtPeriod) => void;
  onDeleteArtwork?: (id: string) => void;
  onDeletePeriod?: (id: string) => void;
  startInEdit?: boolean;
  onStartEditConsumed?: () => void;
}

const DetailModal: React.FC<Props> = ({ open, detail, periods = [], onClose, formatYear, onUpdateArtwork, onUpdatePeriod, onDeleteArtwork, onDeletePeriod, startInEdit, onStartEditConsumed }) => {
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [ea, setEa] = useState<Artwork | null>(null);
  const [ep, setEp] = useState<ArtPeriod | null>(null);
  const [uploadingA, setUploadingA] = useState(false);
  const [uploadingP, setUploadingP] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);
  const [saveError, setSaveError] = useState('');
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const zoomRef = useRef<HTMLDivElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const zoomCloseRef = useRef<HTMLButtonElement | null>(null);
  const backdropPress = useRef<boolean | undefined>(undefined);
  const artworkDescRef = useRef<HTMLTextAreaElement | null>(null);
  const periodDescRef = useRef<HTMLTextAreaElement | null>(null);
  const mediaItem = detail?.type === 'artwork' ? (editing ? ea : detail.artwork) : (editing ? ep : detail?.period);
  const imageUrl = mediaItem?.imageUrl || '';
  const imageTitle = detail?.type === 'artwork' ? (editing ? ea?.title : detail.artwork.title) : (editing ? ep?.name : detail?.period.name);

  useEffect(() => setImageFailed(false), [imageUrl]);

  useEffect(() => {
    if (!open) return;
    const previousFocus = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeButtonRef.current?.focus();
    return () => {
      document.body.style.overflow = previousOverflow;
      previousFocus?.focus();
    };
  }, [open]);

  useEffect(() => {
    if (!previewOpen) return;
    const previousFocus = document.activeElement as HTMLElement | null;
    zoomCloseRef.current?.focus();
    return () => previousFocus?.focus();
  }, [previewOpen]);

  type FormatAction = 'bold' | 'italic' | 'ul' | 'ol' | 'quote';

  const applyFormatting = (target: 'artwork' | 'period', action: FormatAction) => {
    const textarea = target === 'artwork' ? artworkDescRef.current : periodDescRef.current;
    const draft = target === 'artwork' ? ea : ep;
    if (!textarea || !draft) return;

    const value = draft.description || '';
    const start = textarea.selectionStart ?? 0;
    const end = textarea.selectionEnd ?? 0;
    const selected = value.slice(start, end);
    let replacement = selected;
    let nextStart = start;
    let nextEnd = end;

    const withFallback = (text: string, fallback: string) => (text ? text : fallback);

    switch (action) {
      case 'bold': {
        const content = withFallback(selected, 'Bold text');
        replacement = `**${content}**`;
        nextStart = start + 2;
        nextEnd = nextStart + content.length;
        break;
      }
      case 'italic': {
        const content = withFallback(selected, 'Italic text');
        replacement = `_${content}_`;
        nextStart = start + 1;
        nextEnd = nextStart + content.length;
        break;
      }
      case 'ul': {
        const lines = withFallback(selected, 'List item').split('\n');
        const formatted = lines
          .map(line => {
            const trimmed = line.trim();
            const clean = trimmed.replace(/^[-*+]\s+/, '');
            return `- ${clean || 'List item'}`;
          })
          .join('\n');
        replacement = formatted;
        nextStart = start;
        nextEnd = start + formatted.length;
        break;
      }
      case 'ol': {
        const lines = withFallback(selected, 'List item').split('\n');
        const formatted = lines
          .map((line, index) => {
            const trimmed = line.trim();
            const clean = trimmed.replace(/^\d+\.\s+/, '');
            return `${index + 1}. ${clean || 'List item'}`;
          })
          .join('\n');
        replacement = formatted;
        nextStart = start;
        nextEnd = start + formatted.length;
        break;
      }
      case 'quote': {
        const lines = withFallback(selected, 'Quote').split('\n');
        const formatted = lines.map(line => `> ${line.trim() || 'Quote'}`).join('\n');
        replacement = formatted;
        nextStart = start;
        nextEnd = start + formatted.length;
        break;
      }
      default:
        break;
    }

    const isBlock = action === 'ul' || action === 'ol' || action === 'quote';
    let newValue: string;

    if (isBlock) {
  const needsLeadingNewline = start > 0 && value[start - 1] !== '\n';
  const needsTrailingNewline = end < value.length && value[end] !== '\n';
      const prefix = needsLeadingNewline ? '\n' : '';
      const suffix = needsTrailingNewline ? '\n' : '';
      newValue = value.slice(0, start) + prefix + replacement + suffix + value.slice(end);
      nextStart = start + prefix.length;
      nextEnd = nextStart + replacement.length;
    } else {
      newValue = value.slice(0, start) + replacement + value.slice(end);
    }

    if (target === 'artwork' && ea) {
      setEa({ ...ea, description: newValue });
    } else if (target === 'period' && ep) {
      setEp({ ...ep, description: newValue });
    }

    requestAnimationFrame(() => {
      textarea.focus();
      textarea.setSelectionRange(nextStart, nextEnd);
    });
  };
  const handleDelete = async () => {
    if (!ea) return;
    const ok = window.confirm('Delete this artwork?');
    if (!ok) return;
    try {
      setBusy(true);
      const res = await axios.delete(`/api/artworks/${ea.id}`);
      if (res.data?.ok) {
        onDeleteArtwork && onDeleteArtwork(ea.id);
        onClose();
      } else {
        alert('Delete failed');
      }
    } catch (e: any) {
      alert('Delete failed: ' + getErrorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const handleDeletePeriod = async () => {
    if (!ep) return;
    const ok = window.confirm('Delete this era or event? Its artworks will be kept.');
    if (!ok) return;
    try {
      setBusy(true);
      const res = await axios.delete(`/api/periods/${ep.id}`);
      if (res.data?.ok) {
        onDeletePeriod && onDeletePeriod(ep.id);
        onClose();
      } else {
        alert('Delete failed');
      }
    } catch (e: any) {
      alert('Delete failed: ' + getErrorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
        if (e.repeat) return;
        if (previewOpen) setPreviewOpen(false);
        else onClose();
      }
      if (e.key === 'Tab') {
        const scope = previewOpen ? zoomRef.current : dialogRef.current;
        const controls = Array.from(scope?.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled):not([type="hidden"]), textarea:not(:disabled), select:not(:disabled), a[href], [tabindex="0"]') || [])
          .filter(element => getComputedStyle(element).display !== 'none');
        const first = controls[0];
        const last = controls[controls.length - 1];
        if (first && (e.shiftKey ? document.activeElement === first : document.activeElement === last)) {
          e.preventDefault();
          (e.shiftKey ? last : first).focus();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose, previewOpen]);

  useEffect(() => {
    if (!open) {
      setEditing(false);
      return;
    }
    setBusy(false);
    setSaveError('');
    setPreviewOpen(false);
    if (detail?.type === 'artwork') setEa(detail.artwork);
    else setEa(null);
    if (detail?.type === 'period') setEp({ ...detail.period, kind: getPeriodKind(detail.period) });
    else setEp(null);
    setEditing(false);
  }, [detail, open]);

  useEffect(() => {
    if (open && startInEdit) {
      setEditing(true);
      onStartEditConsumed?.();
    }
  }, [open, startInEdit, onStartEditConsumed]);

  if (!open || !detail) return null;

  const renderMedia = () => {
    if (imageUrl && !imageFailed) {
      return (
        <button type="button" className="detail-image-button" aria-label={`View image: ${imageTitle || 'Image'}`} onClick={() => setPreviewOpen(true)}>
          <img src={imageUrl} alt={imageTitle || ''} className="detail-media-img" decoding="async" onError={() => setImageFailed(true)} />
        </button>
      );
    }
    // Period 或无图时的占位
    return (
      <div className="detail-media-fallback">
        <div className="detail-media-fallback-inner">No Image</div>
      </div>
    );
  };

  const renderContent = () => {
    if (detail.type === 'artwork') {
      const a = editing && ea ? ea : detail.artwork;
      const p = periods.find(period => period.id === a.periodId) || (detail.period?.id === a.periodId ? detail.period : undefined);
      return (
        <div className="detail-content-inner">
          {editing ? (
            <>
              <div className="form-row">
                <label htmlFor="edit-art-title">Title</label>
                <input id="edit-art-title" disabled={busy} value={a.title} onChange={e => setEa({ ...a, title: e.target.value })} />
              </div>
              <div className="detail-editor-columns"><div className="form-row">
                <label htmlFor="edit-art-artist">Artist</label>
                <input id="edit-art-artist" disabled={busy} value={a.artist} onChange={e => setEa({ ...a, artist: e.target.value })} />
              </div><div className="form-row">
                <label htmlFor="edit-art-year">Year</label>
                <input id="edit-art-year" disabled={busy} type="number" step="1" value={Number.isNaN(a.year) ? '' : a.year} onChange={e => setEa({ ...a, year: e.target.value === '' ? NaN : Number(e.target.value) })} />
              </div></div>
              <div className="form-row"><label htmlFor="edit-art-era">Era</label><select id="edit-art-era" disabled={busy} value={a.periodId} onChange={event => setEa({ ...a, periodId: event.target.value })}>
                <option value="">None</option>
                {periods.filter(period => getPeriodKind(period) === 'era' || period.id === a.periodId).map(period => <option key={period.id} value={period.id}>{period.name}</option>)}
                {a.periodId && !periods.some(period => period.id === a.periodId) && <option value={a.periodId}>{detail.period?.name || 'Current era'}</option>}
              </select></div>
              <ImageField id="edit-art-image" value={a.imageUrl} onChange={imageUrl => setEa(previous => previous ? { ...previous, imageUrl } : previous)} onBusy={setUploadingA} disabled={busy || uploadingA || uploadingP} showRemove />
              <div className="form-row">
                <label htmlFor="edit-art-notes">Notes</label>
                <div className="markdown-editor">
                  <div className="markdown-toolbar">
                    <button type="button" onClick={() => applyFormatting('artwork', 'bold')} title="Bold">
                      <span style={{ fontWeight: 700 }}>B</span>
                    </button>
                    <button type="button" onClick={() => applyFormatting('artwork', 'italic')} title="Italic">
                      <span style={{ fontStyle: 'italic' }}>I</span>
                    </button>
                    <button type="button" onClick={() => applyFormatting('artwork', 'ul')} title="Bullet list">•</button>
                    <button type="button" onClick={() => applyFormatting('artwork', 'ol')} title="Numbered list">1.</button>
                    <button type="button" onClick={() => applyFormatting('artwork', 'quote')} title="Quote">“</button>
                  </div>
                  <textarea
                    ref={artworkDescRef}
                    id="edit-art-notes" disabled={busy}
                    className="markdown-editor__textarea markdown-editor__textarea--artwork"
                    value={a.description || ''}
                    onChange={e => setEa({ ...(a as Artwork), description: e.target.value })}
                  />
                </div>
              </div>
              <ReferenceEditor items={a.references || []} disabled={busy} onChange={references => setEa(previous => previous ? { ...previous, references } : previous)} />
            </>
          ) : (
            <>
              <h2 className="detail-title">{a.title}</h2>
              <DetailMetadata artist={a.artist} date={formatYear(a.year)} period={p?.name} />
              {a.description && (
                <div className="detail-desc" dangerouslySetInnerHTML={{ __html: markdownToHtml(a.description) }} />
              )}
              <References items={a.references} />
            </>
          )}
        </div>
      );
    }
    const p = editing && ep ? ep : detail.period;
    return (
      <div className="detail-content-inner">
        {editing ? (
          <>
            <div className="form-row">
              <label htmlFor="edit-period-kind">Type</label>
              <select id="edit-period-kind" disabled={busy} value={getPeriodKind(p)} onChange={event => setEp({ ...p, kind: event.target.value as PeriodKind })}>
                <option value="era">Era / movement</option>
                <option value="event">Event / person</option>
              </select>
            </div>
            <div className="form-row">
              <label htmlFor="edit-period-name">Name</label>
              <input id="edit-period-name" disabled={busy} value={p.name} onChange={e => setEp({ ...p, name: e.target.value })} />
            </div>
            <div className="detail-editor-columns"><div className="form-row">
              <label htmlFor="edit-period-start">Start year</label>
              <input id="edit-period-start" disabled={busy} type="number" step="1" value={Number.isNaN(p.startYear) ? '' : p.startYear} onChange={e => setEp({ ...p, startYear: e.target.value === '' ? NaN : Number(e.target.value) })} />
            </div><div className="form-row">
              <label htmlFor="edit-period-end">End year</label>
              <input id="edit-period-end" disabled={busy} type="number" step="1" value={Number.isNaN(p.endYear) ? '' : p.endYear} onChange={e => setEp({ ...p, endYear: e.target.value === '' ? NaN : Number(e.target.value) })} />
            </div></div>
            <div className="form-row">
              <label htmlFor="edit-period-color">Color</label>
              <input id="edit-period-color" disabled={busy} value={p.color} onChange={e => setEp({ ...p, color: e.target.value })} />
            </div>
            <ImageField id="edit-period-image" value={p.imageUrl || ''} onChange={imageUrl => setEp(previous => previous ? { ...previous, imageUrl } : previous)} onBusy={setUploadingP} disabled={busy || uploadingA || uploadingP} showRemove />
            <div className="form-row">
              <label htmlFor="edit-period-notes">Notes</label>
              <div className="markdown-editor">
                <div className="markdown-toolbar">
                  <button type="button" onClick={() => applyFormatting('period', 'bold')} title="Bold">
                    <span style={{ fontWeight: 700 }}>B</span>
                  </button>
                  <button type="button" onClick={() => applyFormatting('period', 'italic')} title="Italic">
                    <span style={{ fontStyle: 'italic' }}>I</span>
                  </button>
                  <button type="button" onClick={() => applyFormatting('period', 'ul')} title="Bullet list">•</button>
                  <button type="button" onClick={() => applyFormatting('period', 'ol')} title="Numbered list">1.</button>
                  <button type="button" onClick={() => applyFormatting('period', 'quote')} title="Quote">“</button>
                </div>
                <textarea
                  ref={periodDescRef}
                  id="edit-period-notes" disabled={busy}
                  className="markdown-editor__textarea"
                  value={p.description || ''}
                  onChange={e => setEp({ ...(p as ArtPeriod), description: e.target.value })}
                />
              </div>
            </div>
            <ReferenceEditor items={p.references || []} disabled={busy} onChange={references => setEp(previous => previous ? { ...previous, references } : previous)} />
          </>
        ) : (
          <>
            <h2 className="detail-title">{p.name}</h2>
            <DetailMetadata date={p.startYear === p.endYear ? formatYear(p.startYear) : `${formatYear(p.startYear)} – ${formatYear(p.endYear)}`} />
            {p.description && (
              <div className="detail-desc" dangerouslySetInnerHTML={{ __html: markdownToHtml(p.description) }} />
            )}
            <References items={p.references} />
          </>
        )}
      </div>
    );
  };

  return (
    <>
    <div className="detail-overlay" aria-hidden={previewOpen || undefined} style={{ pointerEvents: previewOpen ? 'none' : undefined }}
      onPointerDown={event => { backdropPress.current = event.target === event.currentTarget && !previewOpen; }}
      onClick={event => {
        if (event.target !== event.currentTarget || event.detail > 1 || backdropPress.current === false) return;
        if (previewOpen) { setPreviewOpen(false); return; }
        if (!busy && !uploadingA && !uploadingP) onClose();
      }}>
      <div ref={dialogRef} className={`detail-modal${editing ? ' is-editing' : ''}`} role="dialog" aria-modal="true" aria-label="Details" onClick={(e) => e.stopPropagation()}>
        <button ref={closeButtonRef} className="detail-close" disabled={busy || uploadingA || uploadingP} onClick={onClose} aria-label="Close details">×</button>
        <div className="detail-body">
          <figure className="detail-media">
            {renderMedia()}
          </figure>
          <div className="detail-content">
            {renderContent()}
            <div className="modal-actions detail-actions">
              {saveError && <p role="alert" className="detail-save-error">{saveError}</p>}
              {!editing ? (
                <>
                  <button className="btn" onClick={() => { setSaveError(''); setEditing(true); }}>Edit</button>
                  {detail.type === 'artwork' && ea && (
                    <button className="btn btn-del" disabled={busy || uploadingA || uploadingP} onClick={handleDelete} style={{ color: '#b00020' }}>Delete</button>
                  )}
                  {detail.type === 'period' && detail.period && (
                    <button className="btn btn-del" disabled={busy || uploadingA || uploadingP} onClick={handleDeletePeriod} style={{ color: '#b00020' }}>Delete</button>
                  )}
                </>
              ) : (
                <>

                  <button className="btn primary" disabled={busy || uploadingA || uploadingP || !validReferences((detail.type === 'artwork' ? ea?.references : ep?.references) || [])} onClick={async () => {
                    setSaveError('');
                    if (detail.type === 'artwork' && ea) {
                      if (!ea.title.trim() || !ea.artist.trim() || !Number.isSafeInteger(ea.year)) { setSaveError('Enter a title, artist and valid year.'); return; }
                      try {
                        setBusy(true);
                        const response = await axios.put(`/api/artworks/${ea.id}`, { title: ea.title, artist: ea.artist, year: ea.year, imageUrl: ea.imageUrl, description: ea.description, periodId: ea.periodId || null, references: ea.references || [] });
                        if (!response.data?.ok) throw new Error('Save failed. Please retry.');
                        onUpdateArtwork?.(ea);
                        setEditing(false);
                      } catch (e) {
                        setSaveError(getErrorMessage(e));
                      } finally {
                        setBusy(false);
                      }
                    } else if (detail.type === 'period' && ep) {
                      if (!ep.name.trim() || !Number.isSafeInteger(ep.startYear) || !Number.isSafeInteger(ep.endYear) || ep.endYear < ep.startYear) { setSaveError('Check the name and date range.'); return; }
                      if (!/^#[0-9a-f]{6}$/i.test(ep.color)) { setSaveError('Enter a six-digit hex color.'); return; }
                      try {
                        setBusy(true);
                        const response = await axios.put(`/api/periods/${ep.id}`, { name: ep.name, startYear: ep.startYear, endYear: ep.endYear, color: ep.color, description: ep.description, imageUrl: ep.imageUrl || '', kind: ep.kind, references: ep.references || [] });
                        if (!response.data?.ok) throw new Error('Save failed. Please retry.');
                        onUpdatePeriod?.(ep);
                        setEditing(false);
                      } catch (e) {
                        setSaveError(getErrorMessage(e));
                      } finally {
                        setBusy(false);
                      }
                    }
                  }}>Save</button>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
      {previewOpen && imageUrl && !imageFailed && createPortal(
        <div
          ref={zoomRef}
          className="detail-image-preview"
          role="dialog" aria-modal="true" aria-label="Full image"
          onClick={event => { event.stopPropagation(); setPreviewOpen(false); }}
        >
          <button ref={zoomCloseRef} className="detail-zoom-close" onClick={event => { event.stopPropagation(); setPreviewOpen(false); }} aria-label="Close image">×</button>
          <img src={imageUrl} alt={imageTitle || ''} />
        </div>, document.body
      )}
    </>
  );
};

export type { DetailState };
export default DetailModal;
