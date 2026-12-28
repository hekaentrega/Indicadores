'use client';

import { useState, type FormEvent } from 'react';
import { Robot, useFeedback } from '@/components/Robot';
import type { ShowToast } from '@/components/toast';
import { bogotaDay } from '@/domain/dates';
import { toShipments, type Shipment } from '@/domain/shipments';
import { validateSearch } from '@/domain/validation';
import { api, type Session } from '@/lib/api';

export interface SearchResult {
  shipments: Shipment[];
  centro: string;
  inicio: string;
  fin: string;
  partial: boolean;
}

interface Props {
  hidden: boolean;
  onSession: (session: Session) => void;
  onResult: (result: SearchResult) => void;
  onScore: () => void;
  showToast: ShowToast;
}

const FIELDS = [
  { name: 'usuario', label: 'Usuario', type: 'text', placeholder: 'Tu usuario de Heka', autoComplete: 'username' },
  { name: 'clave', label: 'Clave', type: 'password', placeholder: 'Tu clave', autoComplete: 'current-password' },
  { name: 'inicio', label: 'Fecha Inicio', type: 'date' },
  { name: 'fin', label: 'Fecha Fin', type: 'date' },
] as const;

export function SearchOverlay({ hidden, onSession, onResult, onScore, showToast }: Props) {
  const [form, setForm] = useState({ usuario: '', clave: '', inicio: '', fin: '' });
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useFeedback();

  const fail = (title: string, message: string) => setFeedback({ type: 'error', title, message });

  async function search(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    const problem = validateSearch(form, bogotaDay(new Date()));
    if (problem) {
      fail(problem.title, problem.message);
      showToast(problem.toast, 'warn');
      return;
    }

    setBusy(true);
    setFeedback({ type: 'ok', title: 'Autenticando...', message: 'Validando usuario y clave en Heka.', persistent: true });
    try {
      const login = await api.login(form.usuario.trim(), form.clave);
      if (!login.ok) {
        fail('Credenciales inválidas', login.error || 'Usuario o clave incorrectos.');
        showToast('No se pudo autenticar', 'error');
        return;
      }
      if (!login.cedula) return fail('Sin cédula', 'El usuario no tiene cédula asociada en Heka.');
      onSession(login);

      setFeedback({ type: 'ok', title: 'Verificando...', message: 'Usuario autenticado. Consultando indicadores...', persistent: true });
      const data = await api.dashboard(login, form.inicio, form.fin);
      if (!data.ok || data.guias.length === 0) {
        fail('Sin datos', 'No se encontraron envíos para esta cédula en el rango de fechas.');
        showToast('Sin datos para el periodo', 'warn');
        return;
      }
      setFeedback(null);
      onResult({
        shipments: toShipments(data.guias),
        centro: data.centro || '—',
        inicio: form.inicio,
        fin: form.fin,
        partial: data.errores.length > 0,
      });
    } catch {
      fail('Error de conexión', 'No se pudo conectar con Heka. Intenta de nuevo.');
      showToast('Error de conexión', 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div id="searchOverlay" className={hidden ? 'hidden' : ''} inert={hidden}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="corner-logo" src="https://i.imgur.com/3bxAAa2.png" alt="Heka" />
      <div className="search-wrap">
        <Robot feedback={feedback} onDismiss={() => setFeedback(null)} />
        <form className="search-card" onSubmit={search} noValidate>
          <h1>HEKA ENTREGA</h1>
          <p className="subtitle">Ingresa con tu usuario de Heka</p>
          {FIELDS.map(({ name, label, ...input }) => (
            <div className="form-group" key={name}>
              <label htmlFor={name}>{label}</label>
              <input
                {...input}
                id={name}
                value={form[name]}
                onChange={(e) => setForm({ ...form, [name]: e.target.value })}
              />
            </div>
          ))}
          <button className="btn-primary" type="submit" disabled={busy}>
            <span className="shine" />
            ANALIZAR INDICADORES
          </button>
          <button className="btn-score" type="button" onClick={onScore}>
            <i className="fas fa-chart-line" /> Score del Cliente
          </button>
          <p style={{ marginTop: 16, fontSize: '0.72rem', color: 'var(--text-muted)', textAlign: 'center' }}>
            Ingresa documento y rango de fechas para analizar
          </p>
        </form>
      </div>
    </div>
  );
}
