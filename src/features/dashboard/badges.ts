import type { Status } from '@/domain/status';

export const BADGES: Record<Status, { className: string; background: string; color: string }> = {
  'Entrega Exitosa': { className: 'badge-ok', background: 'rgba(34,255,136,0.15)', color: '#22ff88' },
  'En Proceso': { className: 'badge-info', background: 'rgba(232,168,56,0.15)', color: '#e8a838' },
  'Para Reclamar en Oficina': { className: 'badge-warn', background: 'rgba(255,159,28,0.18)', color: '#ff9f1c' },
  Indemnización: { className: 'badge-purple', background: 'rgba(255,176,32,0.15)', color: '#ffb020' },
  'Devuelto al Remitente': { className: 'badge-err', background: 'rgba(255,80,120,0.15)', color: '#ff5078' },
};
