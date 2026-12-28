'use client';

import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import type { ShowToast } from '@/components/toast';
import { BOGOTA, DISPATCHES, LOCALITIES, PICKUP_CARRIERS, SUPPLIES, type SupplyCarrier } from '@/domain/requests';
import { portal, type Location, type Session } from '@/lib/api';

interface Props {
  kind: 'pickup' | 'supply';
  session: Session;
  locations: Location[] | null;
  showToast: ShowToast;
}

const EMPTY = { ciudad: '', direccion: '', barrio: '', localidad: '', aliado: '', cantidad: '', tipoInsumo: '' };

export function RequestForm({ kind, session, locations, showToast }: Props) {
  const [form, setForm] = useState(EMPTY);
  const [quotas, setQuotas] = useState<{ inter: number; servi: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const supply = kind === 'supply';

  useEffect(() => {
    if (!supply) return;
    let alive = true;
    portal
      .quotas(session)
      .then((q) => alive && q.ok && setQuotas(q))
      .catch(() => alive && showToast('No se pudieron consultar tus cupos', 'warn'));
    return () => void (alive = false);
  }, [supply, session, showToast]);

  const select = (key: keyof typeof EMPTY, label: string, options: readonly string[], reset: Partial<typeof EMPTY> = {}) => (
    <div className="form-group">
      <label htmlFor={`${kind}-${key}`}>{label}</label>
      <select id={`${kind}-${key}`} value={form[key]} onChange={(e) => setForm({ ...form, ...reset, [key]: e.target.value })} required>
        <option value="">Selecciona…</option>
        {options.map((o) => (
          <option key={o}>{o}</option>
        ))}
      </select>
    </div>
  );

  const fixed = (label: string, value: ReactNode) => (
    <div className="form-group">
      <span className="portal-label">{label}</span>
      <strong>{value}</strong>
    </div>
  );

  async function send(event: FormEvent) {
    event.preventDefault();
    const needed = supply
      ? [form.direccion, form.aliado, form.tipoInsumo]
      : [form.direccion, form.aliado, form.cantidad, form.barrio.trim()];
    if (needed.some((v) => !v)) return showToast('Completa todos los campos', 'warn');
    setBusy(true);
    try {
      const done = await portal.create(session, kind, form);
      if (!done.ok) return showToast(done.error, 'error');
      showToast(done.aviso ?? `Solicitud creada. Radicado #${done.radicado}`, done.aviso ? 'warn' : 'ok');
      setForm(EMPTY);
    } catch {
      showToast('Error de conexión. Revisa el estado antes de repetir la solicitud.', 'error');
    } finally {
      setBusy(false);
    }
  }

  const cities = [...new Set((locations ?? []).map((l) => l.city))];
  const addresses = (locations ?? []).filter((l) => l.city === form.ciudad).map((l) => l.address);
  const phone = locations?.find((l) => l.address === form.direccion)?.phone;

  return (
    <section className="portal-card">
      <h2>{supply ? 'Gestión Suministros' : 'Solicitar Recogida'}</h2>
      {locations === null && <p className="portal-note">Consultando tus direcciones…</p>}
      {locations?.length === 0 && <p className="portal-note">No encontramos direcciones registradas en tu cuenta.</p>}
      <form onSubmit={send} noValidate>
        <div className="portal-grid">
          {fixed('Nombre', session.nombre)}
          {fixed('Celular de contacto', phone || '—')}
          {select('ciudad', 'Ciudad / Municipio', cities, { direccion: '' })}
          {select('direccion', 'Dirección', addresses)}
          {supply ? (
            <>
              {fixed('Aprobados Inter Rapidísimo', quotas?.inter ?? 'Consultando…')}
              {fixed('Aprobados Servientrega', quotas?.servi ?? 'Consultando…')}
              {select('aliado', 'Aliado logístico', Object.keys(SUPPLIES), { tipoInsumo: '' })}
              {select('tipoInsumo', 'Tipo de insumo', form.aliado ? SUPPLIES[form.aliado as SupplyCarrier] : [])}
            </>
          ) : (
            <>
              <div className="form-group">
                <label htmlFor="barrio">Barrio</label>
                <input id="barrio" maxLength={80} value={form.barrio} onChange={(e) => setForm({ ...form, barrio: e.target.value })} />
              </div>
              {form.ciudad === BOGOTA && select('localidad', 'Localidad', LOCALITIES)}
              {select('aliado', 'Aliado logístico', PICKUP_CARRIERS)}
              {select('cantidad', '¿Cuántos despachos?', DISPATCHES)}
            </>
          )}
        </div>
        <button className="btn-primary" type="submit" disabled={busy || !locations?.length}>
          {busy ? 'Enviando…' : supply ? 'Solicitar Suministros' : 'Enviar Solicitud'}
        </button>
      </form>
    </section>
  );
}
