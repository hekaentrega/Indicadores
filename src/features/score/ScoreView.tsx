import type { ScoreResult } from '@/lib/api';

const CIRCUMFERENCE = 2 * Math.PI * 54;

export function ScoreView({ result: r, onAgain }: { result: ScoreResult; onAgain: () => void }) {
  const stats = [
    { value: r.totalEnvios, label: 'Envíos concluidos' },
    { value: r.exitosas, label: `Exitosos · ${r.tasaExito}%`, color: '#22ff88' },
    { value: r.devueltas, label: `Devoluciones · ${r.tasaDev}%`, color: '#ff5078' },
    { value: r.enProceso, label: 'En proceso', color: '#e8a838' },
  ];
  const small = { fontSize: '0.72rem', color: 'var(--text-muted)' };

  return (
    <div className="score-result-grid">
      <div className="score-result-left">
        <div style={{ textAlign: 'center', marginBottom: 4 }}>
          <div style={{ ...small, fontSize: '0.75rem', letterSpacing: '0.08em', textTransform: 'uppercase' }}>
            {r.nombreCliente || 'Cliente'} · {r.telefono}
          </div>
          <div style={{ ...small, marginTop: 2 }}>{r.periodoLabel || 'Historial disponible'}</div>
        </div>
        <div className="score-ring-wrap">
          <div className="score-ring">
            <svg viewBox="0 0 120 120">
              <circle className="score-track" cx="60" cy="60" r="54" />
              <circle
                className="score-prog"
                cx="60"
                cy="60"
                r="54"
                style={{ stroke: r.color, strokeDashoffset: CIRCUMFERENCE * (1 - r.score / 100) }}
              />
            </svg>
            <div className="score-ring-center">
              <div className="val" style={{ color: r.color }}>
                {r.score}
              </div>
              <div className="lvl" style={{ color: r.color }}>
                {r.nivel}
              </div>
            </div>
          </div>
        </div>
        <div style={{ textAlign: 'center', margin: '6px 0' }}>
          <span
            style={{
              display: 'inline-block',
              padding: '6px 14px',
              borderRadius: 20,
              fontFamily: "'Orbitron',sans-serif",
              fontSize: '0.75rem',
              fontWeight: 700,
              letterSpacing: '0.06em',
              background: `${r.color}22`,
              color: r.color,
              border: `1px solid ${r.color}55`,
            }}
          >
            {r.decision || r.nivel || '—'}
          </span>
        </div>
      </div>
      <div className="score-result-right">
        <div className="score-stats">
          {stats.map((s) => (
            <div className="score-stat" key={s.label}>
              <div className="num" style={{ color: s.color }}>
                {s.value}
              </div>
              <div className="lbl">{s.label}</div>
            </div>
          ))}
        </div>
        {r.oficina > 0 && (
          <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: 6 }}>
            Para reclamar en oficina: <strong style={{ color: '#ff9f1c' }}>{r.oficina}</strong>
          </div>
        )}
        <div className="score-reco">
          <strong>¿Conviene enviar? · Análisis</strong>
          {r.recomendacion}
        </div>
        <div style={{ ...small, margin: '10px 0 4px', lineHeight: 1.4, fontStyle: 'italic' }}>
          Estimación basada en el análisis de múltiples fuentes de datos logísticos e históricos de comportamiento de las
          transportadoras. Los resultados son estimaciones y no constituyen una garantía.
        </div>
        <button className="btn-score" type="button" style={{ alignSelf: 'flex-start', marginTop: 6 }} onClick={onAgain}>
          <i className="fas fa-search" /> Consultar otro teléfono
        </button>
      </div>
    </div>
  );
}
