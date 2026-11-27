import React, { useEffect, useRef, useState } from 'react';
import { ArtPeriod, Artwork } from '../types/timeline';
import { api, getErrorMessage } from '../services/api';
import { getPeriodKind } from '../utils/periodKinds';
import { validAIConfig } from '../utils/aiConfig';
import FormDialog from './FormDialog';
import { genId } from './CreateContentForms';

interface ExtractedPeriod { name: string; startYear: number; endYear?: number; description?: string; kind?: 'era' | 'event'; }
interface ExtractedArtwork { title: string; artist: string; year: number; imageUrl?: string; description?: string; periodName?: string; }
interface Result { periods: ExtractedPeriod[]; artworks: ExtractedArtwork[]; }
interface Draft { periods: ArtPeriod[]; artworks: Artwork[]; }
interface Props { periods: ArtPeriod[]; saving?: boolean; saveError?: string; onClose: () => void; onApply: (data: Draft) => Promise<void>; }
export default function AiImportModal({ periods, onClose, onApply, saving = false, saveError }: Props) {
  const [file, setFile] = useState<File | null>(null), [preview, setPreview] = useState('');
  const [loading, setLoading] = useState(false), [error, setError] = useState(''), [applied, setApplied] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [history, setHistory] = useState<{ filename: string; createdAt: string }[]>([]), [historyError, setHistoryError] = useState('');
  const request = useRef<AbortController | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const draft = useRef<Draft | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    api.get('/api/ai/history', { signal: controller.signal }).then(response => setHistory(response.data?.list || [])).catch(() => { if (!controller.signal.aborted) setHistoryError('Could not load history.'); });
    return () => { controller.abort(); request.current?.abort(); };
  }, []);
  const extract = async () => {
    if (!file || loading || saving || applied) return;
    const controller = new AbortController(); request.current = controller;
    setLoading(true); setError(''); setResult(null); setPreview(''); draft.current = null;
    try {
      const config = { apiKey: (localStorage.getItem('ai.apiKey') || '').trim(), model: (localStorage.getItem('ai.model') || '').trim(), baseUrl: (localStorage.getItem('ai.baseUrl') || '').trim() };
      if (!validAIConfig(config)) throw new Error('Set API URL, model and key in AI settings first.');
      const data = new FormData(); data.append('file', file);
      const document = await api.post('/api/ai/read-doc', data, { signal: controller.signal, timeout: 60000, maxBodyLength: 20 * 1024 * 1024 });
      const text = String(document.data?.text || '');
      if (!text.trim()) throw new Error('No text found in this document.');
      setPreview(text.slice(0, 1200));
      const payload = { text, filename: file.name, ...config };
      const response = await api.post('/api/ai/extract', payload, { signal: controller.signal, timeout: 75000 });
      if (!response.data?.ok) throw new Error(response.data?.error || 'Extraction failed. Please retry.');
      const string = (value: unknown) => typeof value === 'string' ? value : '';
      setResult({
        periods: (Array.isArray(response.data.periods) ? response.data.periods : []).map((period: any) => ({ name: string(period?.name), startYear: typeof period?.startYear === 'number' ? period.startYear : NaN, endYear: period?.endYear == null ? undefined : typeof period.endYear === 'number' ? period.endYear : NaN, description: string(period?.description), kind: period?.kind === 'era' || period?.kind === 'event' ? period.kind : undefined })),
        artworks: (Array.isArray(response.data.artworks) ? response.data.artworks : []).map((artwork: any) => ({ title: string(artwork?.title), artist: string(artwork?.artist), year: typeof artwork?.year === 'number' ? artwork.year : NaN, imageUrl: string(artwork?.imageUrl), description: string(artwork?.description), periodName: string(artwork?.periodName) }))
      });
    } catch (err) { if (!controller.signal.aborted) setError(getErrorMessage(err)); }
    finally { if (!controller.signal.aborted) setLoading(false); }
  };
  const apply = async () => {
    if (!result || saving) return;
    if (!draft.current) {
      const invalid = result.periods.some(period => !period?.name?.trim() || !Number.isSafeInteger(period.startYear) || (period.endYear != null && !Number.isSafeInteger(period.endYear))) || result.artworks.some(artwork => !artwork?.title?.trim() || !artwork?.artist?.trim() || !Number.isSafeInteger(artwork.year));
      if (invalid) { setError('Some records are missing a title, artist or valid year. Correct the document and retry.'); return; }
      const names = new Set(periods.map(period => period.name.trim()));
      const newPeriods: ArtPeriod[] = [];
      result.periods.forEach(period => {
        if (names.has(period.name.trim())) return;
        names.add(period.name.trim());
        const end = period.endYear ?? period.startYear;
        const mapped = { id: genId(), name: period.name.trim(), startYear: Math.min(period.startYear, end), endYear: Math.max(period.startYear, end), color: '#1c1c1c', description: String(period.description || ''), imageUrl: '', kind: period.kind };
        newPeriods.push({ ...mapped, kind: getPeriodKind(mapped) });
      });
      const eraIds = new Map([...periods, ...newPeriods].filter(period => getPeriodKind(period) === 'era').map(period => [period.name.trim(), period.id]));
      draft.current = { periods: newPeriods, artworks: result.artworks.map(artwork => ({ id: genId(), title: artwork.title.trim(), artist: artwork.artist.trim(), year: artwork.year, imageUrl: String(artwork.imageUrl || ''), description: String(artwork.description || ''), periodId: eraIds.get(String(artwork.periodName || '').trim()) || '' })) };
    }
    setApplied(true);
    await onApply(draft.current);
  };
  return <FormDialog wide title="AI import" busy={saving} onClose={onClose} footer={<>
    {saveError && <p role="alert" className="form-error">{saveError}</p>}<button type="button" className="btn primary" disabled={!result || loading || saving || (!result.periods.length && !result.artworks.length)} onClick={() => void apply()}>{saving ? 'Saving…' : 'Import'}</button>
  </>}>
    <div className="form-row"><label htmlFor="import-file">Word file (.docx)</label><input ref={fileInput} hidden id="import-file" type="file" accept=".docx" disabled={loading || saving || applied} onChange={event => {
      const selected = event.target.files?.[0]; setError(''); setResult(null); setPreview(''); draft.current = null;
      if (selected && (!/\.docx$/i.test(selected.name) || selected.size > 20 * 1024 * 1024)) { setFile(null); setError('Choose a .docx file under 20 MB.'); return; }
      setFile(selected || null);
    }} /><div className="form-image-input"><span className="form-file-name">{file?.name || 'No file selected'}</span><button type="button" className="btn" disabled={loading || saving || applied} onClick={() => fileInput.current?.click()}>Choose file</button></div></div>
    <button type="button" className="btn" disabled={loading || saving || applied || !file} onClick={() => void extract()}>{loading ? 'Extracting…' : 'Extract'}</button>
    {error && <p role="alert" className="form-error">{error}</p>}
    {result && <section className="import-review" aria-label="Results">
      <h3>Review · {result.artworks.length} artworks / {result.periods.length} eras or events</h3>
      {!result.periods.length && !result.artworks.length && <p className="form-note">No records found.</p>}
      {result.periods.map((period, index) => <div className="import-review-row" key={index}><span>{period.name || 'Missing name'} · {Number.isSafeInteger(period.startYear) ? period.startYear : 'Invalid year'}–{Number.isSafeInteger(period.endYear ?? period.startYear) ? (period.endYear ?? period.startYear) : 'Invalid year'}</span><select aria-label={`${period.name} category`} disabled={saving || applied} value={period.kind || getPeriodKind({ ...period, id: '', color: '', description: '', imageUrl: '', endYear: period.endYear ?? period.startYear })} onChange={event => setResult({ ...result, periods: result.periods.map((item, i) => i === index ? { ...item, kind: event.target.value as 'era' | 'event' } : item) })}><option value="era">Era / movement</option><option value="event">Event / person</option></select></div>)}
      {result.artworks.map((artwork, index) => <div key={index} className="import-review-row"><span>{artwork.title || 'Missing title'}<br /><small>{artwork.artist || 'Missing artist'} · {Number.isSafeInteger(artwork.year) ? artwork.year : 'Invalid year'}</small></span></div>)}
    </section>}
    {preview && <details className="import-history"><summary>Source text</summary><p style={{ whiteSpace: 'pre-wrap' }}>{preview}</p></details>}
    <details className="import-history"><summary>History</summary>{historyError ? <p>{historyError}</p> : <ul>{history.length ? history.map((item, i) => <li key={i}><span>{item.filename}</span><time>{new Date(item.createdAt).toLocaleString('en-GB')}</time></li>) : <li>No history</li>}</ul>}</details>
  </FormDialog>;
}
