'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ScoreModal } from '@/features/score/ScoreModal';
import type { Session } from '@/lib/api';
import { Starfield } from './Starfield';
import { ThemeToggle } from './ThemeToggle';
import type { ShowToast, ToastType } from './toast';

const TOAST_COLORS: Record<ToastType, string> = { ok: '#ffb020', info: '#ffb020', warn: '#ff9f1c', error: '#ff5078' };

interface Shell {
  showToast: ShowToast;
  openScore: (session: Session | null) => void;
}

const ShellContext = createContext<Shell | null>(null);

export function useShell(): Shell {
  const shell = useContext(ShellContext);
  if (!shell) throw new Error('Falta AppShell');
  return shell;
}

/** Lo que permanece al cambiar de página: fondo, tema, avisos y el Score. */
export function AppShell({ children }: { children: ReactNode }) {
  const [score, setScore] = useState({ open: false, run: 0, session: null as Session | null });
  const [toast, setToast] = useState({ message: '', type: 'ok' as ToastType, visible: false });
  const toastTimer = useRef<number>(undefined);

  const showToast = useCallback<ShowToast>((message, type = 'ok') => {
    window.clearTimeout(toastTimer.current);
    setToast({ message, type, visible: true });
    toastTimer.current = window.setTimeout(() => setToast((t) => ({ ...t, visible: false })), 3800);
  }, []);
  useEffect(() => () => window.clearTimeout(toastTimer.current), []);

  const openScore = useCallback((session: Session | null) => setScore((s) => ({ open: true, run: s.run + 1, session })), []);
  const closeScore = useCallback(() => setScore((s) => ({ ...s, open: false })), []);
  const shell = useMemo(() => ({ showToast, openScore }), [showToast, openScore]);

  return (
    <ShellContext.Provider value={shell}>
      <ThemeToggle />
      <Starfield />
      {children}
      <ScoreModal key={score.run} open={score.open} session={score.session} onClose={closeScore} />
      <div className={`toast${toast.visible ? ' show' : ''}`} style={{ borderColor: TOAST_COLORS[toast.type] }} role="status">
        {toast.message}
      </div>
    </ShellContext.Provider>
  );
}
