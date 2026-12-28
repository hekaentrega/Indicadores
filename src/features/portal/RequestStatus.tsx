'use client';

import { useEffect, useState } from 'react';
import { portal, type RequestRow, type Session } from '@/lib/api';

const PICKUP = ['fecha', 'radicado', 'aliado', 'ciudad', 'direccion', 'estado'] as const;
const SUPPLY = ['fecha', 'radicado', 'aliado', 'tipoInsumo', 'ciudad', 'cantidad', 'estado', 'guia'] as const;
const TITLES: Record<string, string> = { direccion: 'Dirección', tipoInsumo: 'Tipo insumo', guia: 'Guía' };

const date = (value: string) => {
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? value : d.toLocaleString('es-CO', { timeZone: 'America/Bogota' });
};

export function RequestStatus({ kind, session }: { kind: 'pickups' | 'supplies'; session: Session }) {
  const [rows, setRows] = useState<RequestRow[] | null>(null);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const columns = kind === 'pickups' ? PICKUP : SUPPLY;

  useEffect(() => {
    let alive = true;
    portal
      .list(session, kind)
      .then((r) => alive && (r.ok ? setRows(r.rows) : setError(r.error)))
      .catch(() => alive && setError('No se pudo consultar. Intenta de nuevo.'));
    return () => void (alive = false);
  }, [kind, session]);

  const shown = (rows ?? []).filter((r) => Object.values(r).join(' ').toLowerCase().includes(query.trim().toLowerCase()));

  return (
    <section className="portal-card wide">
      <h2>{kind === 'pickups' ? 'Estado Recogidas' : 'Estado Suministros'}</h2>
      <div className="form-group">
        <label htmlFor="status-search">Buscar</label>
        <input id="status-search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Radicado, ciudad, estado…" />
      </div>
      {error ? (
        <p className="portal-note">{error}</p>
      ) : !rows ? (
        <p className="portal-note">Consultando…</p>
      ) : !shown.length ? (
        <p className="portal-note">No se encontraron solicitudes</p>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                {columns.map((c) => (
                  <th key={c}>{TITLES[c] ?? c}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {shown.map((row) => (
                <tr key={`${row.aliado}-${row.radicado}`}>
                  {columns.map((c) => (
                    <td key={c}>{c === 'fecha' ? date(row.fecha) : row[c]}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
