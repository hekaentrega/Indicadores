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

const IMAGES: Record<string, string> = {
  SERVIENTREGA: '/img/servientrega.png',
  'INTER RAPIDISIMO': '/img/inter.png',
  TCC: '/img/tcc.png',
  COORDINADORA: '/img/coordinadora.png',
  'PAPEL CARTA MICROPERFORADO 3 PARTES': '/img/micro-servi.png',
  'PORTA GUIA UN BOLSILLO': '/img/porta-servi.png',
  'GUIA ADHESIVA ESMALTADA MEDIA CARTA / LOGO': '/img/guia-inter.jpg',
};

const EMPTY = { ciudad: '', direccion: '', barrio: '', localidad: '', aliado: '', cantidad: '', tipoInsumo: '' };

export function RequestForm({ kind, session, locations, showToast }: Props) {
  const [form, setForm] = useState(EMPTY);
  const [quotas, setQuotas] = useState<{ inter: number; servi: number; partial: boolean } | null>(null);
  const [quotaError, setQuotaError] = useState(false);
  const [busy, setBusy] = useState(false);
  const supply = kind === 'supply';

  useEffect(() => {
    if (!supply) return;
    let alive = true;
    portal
      .quotas(session)
      .then((q) => {
        if (!q.ok) throw new Error(q.error);
        if (alive) setQuotas(q);
      })
      .catch(() => {
        if (!alive) return;
        setQuotaError(true);
        showToast('No se pudieron consultar tus cupos. Intenta de nuevo en unos minutos.', 'warn');
      });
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

  const cards = (
    name: 'aliado' | 'tipoInsumo',
    className: string,
    options: readonly string[],
    reset: Partial<typeof EMPTY> = {},
  ) => (
    <div className="cards">
      {options.map((value) => (
        <label key={value} className={`${className}${form[name] === value ? ' selected' : ''}`}>
          <input
            type="radio"
            name={`${kind}-${name}`}
            checked={form[name] === value}
            onChange={() => setForm({ ...form, ...reset, [name]: value })}
          />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={IMAGES[value]} alt={value} />
        </label>
      ))}
    </div>
  );

  const personal = (
    <fieldset>
      <legend>Información Personal</legend>
      <div className="portal-grid">
        {fixed('# Documento', session.cedula)}
        {fixed('Nombre y Apellido', session.nombre)}
        {supply && fixed('Aprobados Inter Rapidísimo', quotas?.inter ?? (quotaError ? 'No disponible' : 'Consultando…'))}
        {supply && fixed('Aprobados Servientrega', quotas?.servi ?? (quotaError ? 'No disponible' : 'Consultando…'))}
      </div>
      {quotas?.partial && <p className="portal-note">No pudimos revisar todo tu historial: la cifra puede ser menor a la real.</p>}
    </fieldset>
  );

  const place = (
    <fieldset>
      <legend>{supply ? 'Ubicación de Entrega' : 'Información de Envío'}</legend>
      <div className="portal-grid">
        {select('ciudad', 'Ciudad / Municipio', cities, { direccion: '' })}
        {fixed('Celular de Contacto', phone || '—')}
      </div>
      {select('direccion', supply ? 'Dirección' : 'Dirección de Recogida', addresses)}
      {!supply && (
        <div className="form-group">
          <label htmlFor="barrio">Barrio</label>
          <input
            id="barrio"
            maxLength={80}
            placeholder="Escribe el barrio (obligatorio)"
            value={form.barrio}
            onChange={(e) => setForm({ ...form, barrio: e.target.value })}
          />
        </div>
      )}
      {!supply && form.ciudad === BOGOTA && select('localidad', 'Localidad', LOCALITIES)}
    </fieldset>
  );

  return (
    <section className="portal-card">
      <h2>{supply ? 'Gestión Suministros' : 'Solicitar Recogida'}</h2>
      <p className="portal-note">
        {supply
          ? 'Solicita suministros para tus operativos logísticos'
          : 'Completa el formulario para generar una nueva solicitud de recogida'}
      </p>
      {locations === null && <p className="portal-note">Consultando tus direcciones…</p>}
      {locations?.length === 0 && <p className="portal-note">No encontramos direcciones registradas en tu cuenta.</p>}
      <form onSubmit={send} noValidate>
        {personal}
        {place}
        <fieldset>
          <legend>{supply ? 'Selección de Aliado' : 'Detalles de la Recolección'}</legend>
          <span className="portal-label">Aliado Logístico</span>
          {cards('aliado', 'aliado-card', supply ? Object.keys(SUPPLIES) : PICKUP_CARRIERS, { tipoInsumo: '' })}
          {!supply && select('cantidad', '¿Cuántos despachos?', DISPATCHES)}
        </fieldset>
        {supply && form.aliado && (
          <fieldset>
            <legend>Tipo de Insumo</legend>
            {cards('tipoInsumo', 'insumo-card', SUPPLIES[form.aliado as SupplyCarrier])}
          </fieldset>
        )}
        <button className="btn-primary" type="submit" disabled={busy || !locations?.length}>
          {busy ? 'Enviando…' : supply ? 'Solicitar Suministros' : 'Enviar Solicitud'}
        </button>
      </form>
    </section>
  );
}
