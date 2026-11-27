import React, { useMemo, useRef, useState } from 'react';
import { ArtPeriod, Artwork, PeriodKind } from '../types/timeline';
import { getPeriodKind } from '../utils/periodKinds';
import { ArtworkModal, PeriodModal } from './CreateContentForms';
import AiImportModal from './AiImportModal';
import './AddControls.css';

interface Props {
  periods: ArtPeriod[];
  onAddPeriod: (period: ArtPeriod) => Promise<ArtPeriod>;
  onAddArtwork: (artwork: Artwork) => Promise<Artwork>;
  periodKind?: PeriodKind;
  showPeriod: boolean; setShowPeriod: (value: boolean) => void;
  showArtwork: boolean; setShowArtwork: (value: boolean) => void;
  showAiImport: boolean; setShowAiImport: (value: boolean) => void;
}
export default function AddControls({ periods, onAddPeriod, onAddArtwork, periodKind = 'era', showPeriod, setShowPeriod, showArtwork, setShowArtwork, showAiImport, setShowAiImport }: Props) {
  const options = useMemo(() => periods.filter(period => getPeriodKind(period) === 'era').map(period => ({ id: period.id, name: period.name })), [periods]);
  const [saving, setSaving] = useState(false), [error, setError] = useState('');
  const lock = useRef(false);
  const importedIds = useRef(new Map<string, string>());
  const submit = async (action: () => Promise<void>) => {
    if (lock.current) return;
    lock.current = true; setSaving(true); setError('');
    try { await action(); }
    catch { setError('Save failed. Your draft and completed imports are kept. Retry to continue.'); }
    finally { lock.current = false; setSaving(false); }
  };
  const close = (setter: (value: boolean) => void) => { if (!saving) { setter(false); setError(''); } };
  return <>
    {showArtwork && <ArtworkModal periods={options} saving={saving} saveError={error} onClose={() => close(setShowArtwork)} onSubmit={artwork => void submit(async () => { await onAddArtwork(artwork); setShowArtwork(false); })} />}
    {showPeriod && <PeriodModal key={periodKind} kind={periodKind} saving={saving} saveError={error} onClose={() => close(setShowPeriod)} onSubmit={period => void submit(async () => { await onAddPeriod(period); setShowPeriod(false); })} />}
    {showAiImport && <AiImportModal periods={periods} saving={saving} saveError={error} onClose={() => { close(setShowAiImport); if (!saving) importedIds.current.clear(); }} onApply={async draft => { await submit(async () => {
      for (const period of draft.periods) if (!importedIds.current.has(period.id)) { const saved = await onAddPeriod(period); importedIds.current.set(period.id, saved.id); }
      for (const artwork of draft.artworks) if (!importedIds.current.has(artwork.id)) { const saved = await onAddArtwork({ ...artwork, periodId: importedIds.current.get(artwork.periodId) || artwork.periodId }); importedIds.current.set(artwork.id, saved.id); }
      setShowAiImport(false); importedIds.current.clear();
    }); }} />}
  </>;
}
