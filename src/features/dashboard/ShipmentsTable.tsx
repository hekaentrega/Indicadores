import { money, statusLabel, type Shipment } from '@/domain/shipments';
import { BADGES } from './badges';

const LIMIT = 200;
const HEADERS = ['Guía', 'Fecha', 'Estado', 'Transportadora', 'Ciudad Dest.', 'Recaudo', 'Costo Envío', 'Tipo'];

export function ShipmentsTable({ shipments, onSelect }: { shipments: Shipment[]; onSelect: (g: Shipment) => void }) {
  return (
    <div className="table-section">
      <h3>
        <span>
          <i className="fas fa-list" /> Guías ({shipments.length})
        </span>
        <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
          {shipments.length > LIMIT ? `Mostrando primeras ${LIMIT}` : ''}
        </span>
      </h3>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              {HEADERS.map((h) => (
                <th key={h}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {shipments.slice(0, LIMIT).map((g, i) => (
              <tr
                key={`${g.guiaTransportadora}-${i}`}
                tabIndex={0}
                onClick={() => onSelect(g)}
                onKeyDown={(e) => e.key === 'Enter' && onSelect(g)}
              >
                <td style={{ color: 'var(--neon-cyan)', fontWeight: 500 }}>{g.guiaTransportadora || '—'}</td>
                <td>{g.fecha || '—'}</td>
                <td>
                  <span className={`badge ${BADGES[g.estado].className}`} title={g.estadoOriginal}>
                    {statusLabel(g)}
                  </span>
                </td>
                <td>{g.transportadora || '—'}</td>
                <td>{g.ciudadDestino || '—'}</td>
                <td>{money(g.recaudo)}</td>
                <td>{money(g.costoEnvio)}</td>
                <td>{g.tipo || '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
