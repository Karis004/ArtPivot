import React, { useState } from 'react';
import { ArtPeriod, Artwork, PeriodKind, ReferenceLink } from '../types/timeline';
import FormDialog from './FormDialog';
import ImageField from './ImageField';
import { ReferenceEditor } from './References';
import { validReferences } from '../utils/references';

export const genId = () => Math.random().toString(36).slice(2);
const validYear = (year: number | '') => year !== '' && Number.isSafeInteger(year);
const readYear = (value: string): number | '' => value === '' ? '' : Number(value);
interface Common { saveError?: string; saving?: boolean; onClose: () => void; }

export function ArtworkModal({ periods, onSubmit, onClose, saveError, saving = false }: Common & { periods: { id: string; name: string }[]; onSubmit: (artwork: Artwork) => void }) {
  const [title, setTitle] = useState(''), [artist, setArtist] = useState('');
  const [year, setYear] = useState<number | ''>('');
  const [imageUrl, setImageUrl] = useState(''), [description, setDescription] = useState(''), [periodId, setPeriodId] = useState('');
  const [uploading, setUploading] = useState(false);
  const [references, setReferences] = useState<ReferenceLink[]>([]);
  const busy = saving || uploading, invalid = !title.trim() || !artist.trim() || !validYear(year) || !validReferences(references);
  return <FormDialog title="Add artwork" onClose={onClose} busy={busy} footer={<>
    {saveError && <p role="alert" className="form-error">{saveError}</p>}<button type="submit" form="create-artwork" className="btn primary" disabled={busy || invalid}>{saving ? 'Saving…' : 'Add'}</button>
  </>}><form id="create-artwork" onSubmit={event => { event.preventDefault(); if (!busy && !invalid) onSubmit({ id: genId(), title: title.trim(), artist: artist.trim(), year: Number(year), imageUrl: imageUrl.trim(), description, periodId, references }); }}>
    <div className="form-row"><label htmlFor="art-title">Title</label><input id="art-title" required value={title} disabled={busy} onChange={event => setTitle(event.target.value)} /></div>
    <div className="form-columns"><div className="form-row"><label htmlFor="art-artist">Artist</label><input id="art-artist" required value={artist} disabled={busy} onChange={event => setArtist(event.target.value)} /></div>
      <div className="form-row"><label htmlFor="art-year">Year</label><input id="art-year" type="number" step="1" required value={year} disabled={busy} onChange={event => setYear(readYear(event.target.value))} /></div></div>
    <div className="form-row"><label htmlFor="art-era">Era</label><select id="art-era" value={periodId} disabled={busy} onChange={event => setPeriodId(event.target.value)}><option value="">None</option>{periods.map(period => <option key={period.id} value={period.id}>{period.name}</option>)}</select></div>
    <ImageField id="art-image" value={imageUrl} onChange={setImageUrl} onBusy={setUploading} disabled={saving} />
    <div className="form-row"><label htmlFor="art-description">Notes</label><textarea id="art-description" rows={3} value={description} disabled={busy} onChange={event => setDescription(event.target.value)} /></div>
    <ReferenceEditor items={references} onChange={setReferences} disabled={busy} />
  </form></FormDialog>;
}

export function PeriodModal({ kind, onSubmit, onClose, saveError, saving = false }: Common & { kind: PeriodKind; onSubmit: (period: ArtPeriod) => void }) {
  const [name, setName] = useState(''), [description, setDescription] = useState(''), [imageUrl, setImageUrl] = useState('');
  const [start, setStart] = useState<number | ''>(''), [end, setEnd] = useState<number | ''>('');
  const [range, setRange] = useState(kind === 'era'), [uploading, setUploading] = useState(false);
  const [references, setReferences] = useState<ReferenceLink[]>([]);
  const busy = saving || uploading;
  const reversed = range && validYear(start) && validYear(end) && Number(end) < Number(start);
  const invalid = !name.trim() || !validYear(start) || (range && !validYear(end)) || reversed || !validReferences(references);
  const title = kind === 'era' ? 'Add era' : 'Add event';
  return <FormDialog title={title} onClose={onClose} busy={busy} footer={<>
    {saveError && <p role="alert" className="form-error">{saveError}</p>}<button type="submit" form="create-period" className="btn primary" disabled={busy || invalid}>{saving ? 'Saving…' : 'Add'}</button>
  </>}><form id="create-period" onSubmit={event => { event.preventDefault(); if (!busy && !invalid) onSubmit({ id: genId(), name: name.trim(), kind, startYear: Number(start), endYear: range ? Number(end) : Number(start), color: '#1c1c1c', description, imageUrl: imageUrl.trim(), references }); }}>
    <div className="form-row"><label htmlFor="period-name">{kind === 'era' ? 'Era name' : 'Event name'}</label><input id="period-name" required value={name} disabled={busy} onChange={event => setName(event.target.value)} /></div>
    {kind === 'event' && <fieldset className="form-choice" disabled={busy}><legend>Event date</legend><label><input type="radio" name="event-time" checked={!range} onChange={() => setRange(false)} />Single year</label><label><input type="radio" name="event-time" checked={range} onChange={() => setRange(true)} />Date range</label></fieldset>}
    <div className={range ? 'form-columns' : undefined}><div className="form-row"><label htmlFor="period-start">{range ? 'Start year' : 'Year'}</label><input id="period-start" type="number" step="1" required disabled={busy} value={start} onChange={event => setStart(readYear(event.target.value))} /></div>
      {range && <div className="form-row"><label htmlFor="period-end">End year</label><input id="period-end" type="number" step="1" required disabled={busy} value={end} onChange={event => setEnd(readYear(event.target.value))} /></div>}</div>
    {reversed && <p role="alert" className="form-error">End year must not be earlier than start year.</p>}
    <div className="form-row" style={{ marginTop: 20 }}><label htmlFor="period-description">Notes</label><textarea id="period-description" rows={3} disabled={busy} value={description} onChange={event => setDescription(event.target.value)} /></div>
    <ImageField id="period-image" value={imageUrl} onChange={setImageUrl} onBusy={setUploading} disabled={saving} />
    <ReferenceEditor items={references} onChange={setReferences} disabled={busy} />
  </form></FormDialog>;
}
