'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Dashboard } from '@/features/dashboard/Dashboard';
import { LoadingOverlay } from '@/features/auth/LoadingOverlay';
import { SearchOverlay, type SearchResult } from '@/features/auth/SearchOverlay';
import { ScoreModal } from '@/features/score/ScoreModal';
import type { Session } from '@/lib/api';
import { Starfield } from './Starfield';
import { ThemeToggle } from './ThemeToggle';
import type { ShowToast, ToastType } from './toast';

const TOAST_COLORS: Record<ToastType, string> = { ok: '#ffb020', info: '#ffb020', warn: '#ff9f1c', error: '#ff5078' };

export function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [result, setResult] = useState<SearchResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [scoreOpen, setScoreOpen] = useState(false);
  const [scoreRun, setScoreRun] = useState(0);
  const [toast, setToast] = useState({ message: '', type: 'ok' as ToastType, visible: false });
  const toastTimer = useRef<number>(undefined);

  const showToast = useCallback<ShowToast>((message, type = 'ok') => {
    window.clearTimeout(toastTimer.current);
    setToast({ message, type, visible: true });
    toastTimer.current = window.setTimeout(() => setToast((t) => ({ ...t, visible: false })), 3800);
  }, []);
  useEffect(() => () => window.clearTimeout(toastTimer.current), []);

  const openScore = () => {
    setScoreRun((n) => n + 1);
    setScoreOpen(true);
  };
  const closeScore = useCallback(() => setScoreOpen(false), []);

  const onResult = (next: SearchResult) => {
    setResult(next);
    setLoading(true);
  };

  const onLoaded = useCallback(() => {
    setLoading(false);
    if (!result) return;
    if (result.partial)
      showToast('Algunos datos no pudieron cargarse por completo. Revisa e intenta de nuevo.', 'warn');
    else if (result.shipments.length === 0) showToast('No se encontraron guías', 'warn');
    else showToast(`Cargadas ${result.shipments.length} guías`);
  }, [result, showToast]);

  return (
    <>
      <ThemeToggle />
      <Starfield />
      <SearchOverlay
        hidden={result !== null}
        onSession={setSession}
        onResult={onResult}
        onScore={openScore}
        showToast={showToast}
      />
      {loading && <LoadingOverlay onDone={onLoaded} />}
      {result && !loading && (
        <Dashboard result={result} onScore={openScore} onNewSearch={() => setResult(null)} showToast={showToast} />
      )}
      <ScoreModal key={scoreRun} open={scoreOpen} session={session} onClose={closeScore} />
      <div
        className={`toast${toast.visible ? ' show' : ''}`}
        style={{ borderColor: TOAST_COLORS[toast.type] }}
        role="status"
      >
        {toast.message}
      </div>
    </>
  );
}
