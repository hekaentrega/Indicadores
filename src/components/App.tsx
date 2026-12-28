'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { LoginOverlay } from '@/features/auth/LoginOverlay';
import { Portal } from '@/features/portal/Portal';
import { ScoreModal } from '@/features/score/ScoreModal';
import type { Session } from '@/lib/api';
import { Starfield } from './Starfield';
import { ThemeToggle } from './ThemeToggle';
import type { ShowToast, ToastType } from './toast';

const TOAST_COLORS: Record<ToastType, string> = { ok: '#ffb020', info: '#ffb020', warn: '#ff9f1c', error: '#ff5078' };

export function App() {
  const [session, setSession] = useState<Session | null>(null);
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

  return (
    <>
      <ThemeToggle />
      <Starfield />
      {session ? (
        <Portal session={session} onScore={openScore} onExit={() => setSession(null)} showToast={showToast} />
      ) : (
        <LoginOverlay onSession={setSession} onScore={openScore} showToast={showToast} />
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
