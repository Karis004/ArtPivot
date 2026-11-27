import React, { useCallback, useEffect, useMemo, useState } from 'react';
import './App.css';

import VerticalTimeline from './components/VerticalTimeline';
import AddControls from './components/AddControls';
import AiSettings from './components/AiSettings';
import HeaderMenu from './components/HeaderMenu';
import { ArtPeriod, Artwork, PeriodKind } from './types/timeline';
import DetailModal, { DetailState } from './components/DetailModal';
import PreviewPane from './components/PreviewPane';
import { useTimelinePosition } from './hooks/useTimelinePosition';
import { usePanelMotion } from './hooks/usePanelMotion';
import { api as axios, getErrorMessage, toArtwork, toPeriod } from './services/api';

function App() {
  // 从后端加载数据
  const [periods, setPeriods] = useState<ArtPeriod[]>([]);
  const [artworks, setArtworks] = useState<Artwork[]>([]);
  const [detail, setDetail] = useState<DetailState | undefined>(undefined);
  const [previewMode, setPreviewMode] = useState<'side-pane' | 'modal'>('side-pane');
  const { mainRef, capture: capturePanelMotion, settling: panelSettling } = usePanelMotion(previewMode === 'side-pane' && !!detail);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [modalEntryMode, setModalEntryMode] = useState<'view' | 'edit'>('view');
  const consumeModalEntryMode = useCallback(() => setModalEntryMode('view'), [setModalEntryMode]);

  // Modal states
  const [showAddArtwork, setShowAddArtwork] = useState(false);
  const [showAddPeriod, setShowAddPeriod] = useState(false);
  const [showAiImport, setShowAiImport] = useState(false);
  const [showAiSettings, setShowAiSettings] = useState(false);
  const [newPeriodKind, setNewPeriodKind] = useState<PeriodKind>('era');

  // 仅为提供 formatYear 给弹窗使用（避免重复逻辑）
  const { formatYear } = useTimelinePosition(periods, artworks);

  const periodMap = useMemo(() => new Map(periods.map(p => [p.id, p])), [periods]);

  // Loading and retry share the original page layout.
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setLoadError('');
    Promise.all([
      axios.get('/api/periods', { signal: controller.signal }),
      axios.get('/api/artworks', { signal: controller.signal })
    ]).then(([pRes, aRes]) => {
      if (!pRes.data?.ok || !aRes.data?.ok) throw new Error('Could not load data. Please retry.');
      setPeriods((pRes.data.list || []).map(toPeriod));
      setArtworks((aRes.data.list || []).map(toArtwork));
    }).catch(error => {
      if (!controller.signal.aborted) setLoadError(getErrorMessage(error));
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });
    return () => controller.abort();
  }, [loadAttempt]);

  return (
    <div className="App">
      <header className="app-header">
        <h1>ArtPivot</h1>
        <div className="app-header-actions">
          <HeaderMenu onArtwork={() => setShowAddArtwork(true)} onEra={() => { setNewPeriodKind('era'); setShowAddPeriod(true); }} onEvent={() => { setNewPeriodKind('event'); setShowAddPeriod(true); }} onImport={() => setShowAiImport(true)} onSettings={() => setShowAiSettings(true)} />
        </div>
      </header>

      <main ref={mainRef} className="era-layout-main" style={{ position: 'relative', paddingRight: previewMode === 'side-pane' && !!detail ? 'calc(var(--era-preview-width) + 32px)' : 0 }}>
        {loading && <div style={{ padding: 12, color: '#666' }}>Loading…</div>}
        {loadError && <div role="alert" style={{ padding: 12, color: '#666' }}>{loadError} <button className="btn" onClick={() => setLoadAttempt(value => value + 1)}>Retry</button></div>}
        
        <AiSettings open={showAiSettings} setOpen={setShowAiSettings} />
        
        <AddControls
          periods={periods}
          onAddPeriod={async (p: ArtPeriod) => {
            const res = await axios.post('/api/periods', { name: p.name, startYear: p.startYear, endYear: p.endYear, color: p.color, description: p.description, imageUrl: p.imageUrl || '', kind: p.kind, references: p.references || [] });
            const np = toPeriod(res.data.item);
            setPeriods(prev => [...prev, np]);
            return np;
          }}
          onAddArtwork={async (a: Artwork) => {
            const res = await axios.post('/api/artworks', { title: a.title, artist: a.artist, year: a.year, imageUrl: a.imageUrl, description: a.description, periodId: a.periodId || null, references: a.references || [] });
            const na = toArtwork(res.data.item);
            setArtworks(prev => [...prev, na]);
            return na;
          }}
          periodKind={newPeriodKind}
          showPeriod={showAddPeriod}
          setShowPeriod={setShowAddPeriod}
          showArtwork={showAddArtwork}
          setShowArtwork={setShowAddArtwork}
          showAiImport={showAiImport}
          setShowAiImport={setShowAiImport}
        />
        <div>
          <VerticalTimeline
            periods={periods}
            artworks={artworks}
            onSelectArtwork={(a, p) => { capturePanelMotion(); setDetail({ type: 'artwork', artwork: a, period: p ?? periodMap.get(a.periodId) }); }}
            onSelectPeriod={(p) => { capturePanelMotion(); setDetail({ type: 'period', period: p }); }}
            selectedArtworkId={detail?.type === 'artwork' ? detail.artwork.id : undefined}
            selectedPeriodId={detail?.type === 'period' ? detail.period.id : undefined}
            mode="eras"
            ready={!loading && !loadError}
            showZoom={!detail && !panelSettling && !showAddArtwork && !showAddPeriod && !showAiImport && !showAiSettings}
          />
        </div>
        {previewMode === 'side-pane' && (
          <PreviewPane
            open={!!detail}
            detail={detail}
            formatYear={formatYear}
            onClose={() => { capturePanelMotion(); setDetail(undefined); }}
            onSwitchToModal={() => {
              capturePanelMotion();
              setModalEntryMode('view');
              setPreviewMode('modal');
            }}
            onEdit={() => {
              capturePanelMotion();
              setModalEntryMode('edit');
              setPreviewMode('modal');
            }}
          />
        )}
        <DetailModal
          open={!!detail && previewMode === 'modal'}
          detail={detail}
          periods={periods}
          onClose={() => { setDetail(undefined); setPreviewMode('side-pane'); consumeModalEntryMode(); }}
          formatYear={formatYear}
          onUpdateArtwork={(a) => {
            setArtworks(prev => prev.map(x => x.id === a.id ? a : x));
            setDetail(d => d && d.type === 'artwork' ? { ...d, artwork: a, period: periodMap.get(a.periodId) } : d);
          }}
          onUpdatePeriod={(p) => {
            setPeriods(prev => prev.map(x => x.id === p.id ? p : x));
            setDetail(d => d && d.type === 'period' ? { ...d, period: p } : d);
          }}
          startInEdit={modalEntryMode === 'edit'}
          onStartEditConsumed={consumeModalEntryMode}
          onDeleteArtwork={(id) => {
            setArtworks(prev => prev.filter(x => x.id !== id));
            setDetail(undefined);
            setPreviewMode('side-pane');
            consumeModalEntryMode();
          }}
          onDeletePeriod={(id) => {
            setPeriods(prev => prev.filter(x => x.id !== id));
            setArtworks(prev => prev.map(a => a.periodId === id ? { ...a, periodId: '' } : a));
            setDetail(undefined);
            setPreviewMode('side-pane');
            consumeModalEntryMode();
          }}
        />
      </main>
    </div>
  );
}

export default App;
