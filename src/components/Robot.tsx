'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

export interface Feedback {
  type: 'ok' | 'error';
  title: string;
  message: string;
  /** No se cierra solo: a los 5 s avisa que la consulta sigue en curso. */
  persistent?: boolean;
}

export function useFeedback() {
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const timer = useRef<number>(undefined);

  const show = useCallback((next: Feedback | null) => {
    window.clearTimeout(timer.current);
    setFeedback(next);
    if (!next) return;
    timer.current = window.setTimeout(
      () =>
        setFeedback(
          next.persistent
            ? { ...next, title: 'Sigue verificando…', message: 'Aún estamos consultando los registros, por favor espera…' }
            : null,
        ),
      5000,
    );
  }, []);

  useEffect(() => () => window.clearTimeout(timer.current), []);
  return [feedback, show] as const;
}

export function Robot({
  feedback,
  onDismiss,
  className = '',
}: {
  feedback: Feedback | null;
  onDismiss: () => void;
  className?: string;
}) {
  const sad = feedback?.type === 'error';
  return (
    <div className={`robot-side ${className}`}>
      {/* eslint-disable @next/next/no-img-element */}
      <img className={`robot-img${sad ? '' : ' active'}`} src="https://i.imgur.com/vs5SDlc.png" alt="Robot feliz" />
      <img className={`robot-img${sad ? ' active' : ''}`} src="https://i.imgur.com/L2bOzG8.png" alt="Robot triste" />
      {/* eslint-enable @next/next/no-img-element */}
      <div className={`search-feedback${feedback ? ` show ${feedback.type}` : ''}`} role="status">
        {feedback && (
          <>
            <button type="button" className="fb-close" aria-label="Cerrar" onClick={onDismiss}>
              ×
            </button>
            <div className="fb-title">
              <span className="fb-icon">{sad ? '✕' : '✓'}</span> {feedback.title}
            </div>
            <div className="fb-msg">{feedback.message}</div>
          </>
        )}
      </div>
    </div>
  );
}
