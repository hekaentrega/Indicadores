'use client';

import { useCallback, useState, type FormEvent } from 'react';
import type { ShowToast } from '@/components/toast';
import { bogotaDay } from '@/domain/dates';
import { toShipments, type Shipment } from '@/domain/shipments';
import { validateSearch } from '@/domain/validation';
import { LoadingOverlay } from '@/features/auth/LoadingOverlay';
import { Dashboard } from '@/features/dashboard/Dashboard';
import { api, type Session } from '@/lib/api';

export interface SearchResult {
  shipments: Shipment[];
  centro: string;
  inicio: string;
  fin: string;
  partial: boolean;
}

export function Indicators({ session, onScore, showToast }: { session: Session; onScore: () => void; showToast: ShowToast }) {
  const [range, setRange] = useState({ inicio: '', fin: '' });
  const [result, setResult] = useState<SearchResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);

  async function search(event: FormEvent) {
    event.preventDefault();
    const problem = validateSearch({ usuario: 'sesion', clave: 'sesion', ...range }, bogotaDay(new Date()));
    if (problem) return showToast(problem.message, 'warn');
    setBusy(true);
    try {
      const data = await api.dashboard(session, range.inicio, range.fin);
      if (!data.ok || data.guias.length === 0) return showToast('No se encontraron envíos en ese rango', 'warn');
      setResult({ shipments: toShipments(data.guias), centro: data.centro || '—', ...range, partial: data.errores.length > 0 });
      setLoading(true);
    } catch {
      showToast('Error de conexión', 'error');
    } finally {
      setBusy(false);
    }
  }

  const onLoaded = useCallback(() => {
    setLoading(false);
    if (result?.partial) showToast('Algunos datos no pudieron cargarse por completo.', 'warn');
    else showToast(`Cargadas ${result?.shipments.length ?? 0} guías`);
  }, [result, showToast]);

  if (loading) return <LoadingOverlay onDone={onLoaded} />;
  if (result)
    return <Dashboard result={result} onScore={onScore} onNewSearch={() => setResult(null)} showToast={showToast} />;

  return (
    <section className="portal-card">
      <h2>Indicadores</h2>
      <form onSubmit={search} noValidate>
        {(['inicio', 'fin'] as const).map((key) => (
          <div className="form-group" key={key}>
            <label htmlFor={key}>{key === 'inicio' ? 'Fecha Inicio' : 'Fecha Fin'}</label>
            <input id={key} type="date" value={range[key]} onChange={(e) => setRange({ ...range, [key]: e.target.value })} />
          </div>
        ))}
        <button className="btn-primary" type="submit" disabled={busy}>
          {busy ? 'Consultando…' : 'ANALIZAR INDICADORES'}
        </button>
      </form>
    </section>
  );
}
