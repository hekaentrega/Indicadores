'use client';

import { useEffect, useState } from 'react';

const MESSAGES = [
  'Inicializando núcleo Heka…',
  'Consultando documento…',
  'Buscando envíos…',
  'Sincronizando historial…',
  'Organizando estados…',
  'Calculando indicadores…',
  'Ensamblando panel…',
  'Preparando filtros…',
];
const CEILING = 86;
const MIN_DURATION = 5000;
const BOT = 'https://raw.githubusercontent.com/Heka-Envios/Stock/main/imagenes/compressed-heka_bot%20(2)%20(1)%20(1).webm';

function nextProgress(p: number): number {
  const [spread, base] = p < 12 ? [2.8, 1.4] : p < 35 ? [3.6, 0.9] : p < 55 ? [2.2, 0.5] : p < 72 ? [1.4, 0.25] : [0.7, 0.12];
  const pause = Math.random() < 0.08 ? 0.15 : 1;
  return Math.min(CEILING, p + (Math.random() * spread + base) * pause);
}

/** Animación de carga de al menos 5 segundos. */
export function LoadingOverlay({ onDone }: { onDone: () => void }) {
  const [state, setState] = useState({ progress: 0, finishing: false });

  useEffect(() => {
    let progress = 0;
    let finishing = false;
    let done: number | undefined;
    let timer = window.setInterval(() => {
      progress = nextProgress(progress);
      setState({ progress, finishing });
    }, 220);

    const finish = window.setTimeout(() => {
      finishing = true;
      window.clearInterval(timer);
      timer = window.setInterval(() => {
        progress = Math.min(100, progress + Math.max((100 - progress) * 0.18, 2.4) + Math.random() * 1.5);
        setState({ progress, finishing });
        if (progress >= 100) {
          window.clearInterval(timer);
          done = window.setTimeout(onDone, 420);
        }
      }, 45);
    }, MIN_DURATION);

    return () => {
      window.clearInterval(timer);
      window.clearTimeout(finish);
      window.clearTimeout(done);
    };
  }, [onDone]);

  const { progress, finishing } = state;
  const message = finishing
    ? progress >= 99.5
      ? 'Panel listo ✓'
      : 'Finalizando ensamblaje…'
    : MESSAGES[Math.min(MESSAGES.length - 1, Math.floor((progress / CEILING) * MESSAGES.length))];

  return (
    <div id="loadingOverlay" className="show">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="corner-logo" src="https://i.imgur.com/3bxAAa2.png" alt="Heka" />
      <div className="loader-stage">
        <div className="loader-side-by-side">
          <div className="loader-robot-clean">
            <video autoPlay muted loop playsInline src={BOT} />
          </div>
          <div className="loader-pct-block">
            <div className="loader-pct-display">{progress.toFixed(2)}%</div>
            <div className="loader-pct-sub">sincronizando</div>
            <div className="loader-bar-track">
              <div className="loader-bar-fill" style={{ width: `${progress}%` }} />
            </div>
          </div>
        </div>
        <div className="loader-msg">
          <span className="typed">{message}</span>
        </div>
        <div className="loader-brand">HEKA ENTREGA</div>
      </div>
    </div>
  );
}
