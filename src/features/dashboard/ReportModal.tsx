'use client';

import { useState, type CSSProperties, type FormEvent } from 'react';
import { Modal } from '@/components/Modal';
import type { ShowToast } from '@/components/toast';
import type { Shipment } from '@/domain/shipments';
import { downloadExcel } from '@/lib/export';

const FIELD: CSSProperties = {
  width: '100%',
  background: 'rgba(30,18,6,0.65)',
  border: '1px solid rgba(255,176,32,0.25)',
  borderRadius: 8,
  padding: 12,
  color: 'var(--text-primary)',
  outline: 'none',
};

interface Props {
  shipments: Shipment[];
  centro: string;
  onClose: () => void;
  showToast: ShowToast;
}

/** Sin servidor propio no se pueden enviar adjuntos: se descarga el Excel y se abre el correo del usuario. */
export function ReportModal({ shipments, centro, onClose, showToast }: Props) {
  const [to, setTo] = useState('');
  const [subject, setSubject] = useState(`Reporte Heka Indicadores — ${centro}`);

  async function send(event: FormEvent) {
    event.preventDefault();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to.trim())) return showToast('Ingresa un correo válido', 'warn');
    const body = `Hola,\n\nAdjunto el reporte de indicadores Heka con ${shipments.length} guías.\nCentro: ${centro}\nGenerado: ${new Date().toLocaleString('es-CO')}`;
    try {
      await downloadExcel(shipments);
    } catch {
      return showToast('No se pudo generar el Excel', 'error');
    }
    const query = `subject=${encodeURIComponent(subject.trim() || 'Reporte Heka Indicadores')}&body=${encodeURIComponent(body)}`;
    window.location.href = `mailto:${encodeURIComponent(to.trim())}?${query}`;
    showToast('Excel descargado: adjúntalo al correo', 'info');
    onClose();
  }

  return (
    <Modal id="modalEmail" open label="Enviar reporte por email" onClose={onClose} boxStyle={{ maxWidth: 420 }}>
      <div className="modal-body">
        <h2>Enviar reporte por email</h2>
        <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', margin: '8px 0 16px' }}>
          Se descargará el Excel con las guías filtradas y se abrirá tu correo para que lo adjuntes.
        </p>
        <form onSubmit={send} noValidate>
          <div className="form-group">
            <label htmlFor="emailDestino">Correo destinatario</label>
            <input id="emailDestino" type="email" placeholder="ejemplo@correo.com" style={FIELD} value={to} onChange={(e) => setTo(e.target.value)} />
          </div>
          <div className="form-group">
            <label htmlFor="emailAsunto">Asunto (opcional)</label>
            <input id="emailAsunto" type="text" style={FIELD} value={subject} onChange={(e) => setSubject(e.target.value)} />
          </div>
          <button className="btn-primary" type="submit">
            <i className="fas fa-paper-plane" /> PREPARAR CORREO
          </button>
        </form>
      </div>
    </Modal>
  );
}
