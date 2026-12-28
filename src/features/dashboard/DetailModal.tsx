import { Modal } from '@/components/Modal';
import { money, statusLabel, type Shipment } from '@/domain/shipments';
import { BADGES } from './badges';

type Item = [label: string, value: string, variant?: 'full' | 'highlight'];

const sections = (g: Shipment): { title: string; icon: string; items: Item[] }[] => [
  {
    title: 'Envío',
    icon: 'fa-truck',
    items: [
      ['Fecha', g.fecha],
      ['Transportadora', g.transportadora],
      ['Tipo Pago', g.tipo],
      ['Tipo Entrega', g.tipoEntrega],
      ['Costo Envío', money(g.costoEnvio), 'highlight'],
      ['Recaudo', money(g.recaudo), 'highlight'],
      ['Peso', `${g.peso} kg`],
    ],
  },
  {
    title: 'Destinatario',
    icon: 'fa-user',
    items: [
      ['Nombre', g.nombreDest],
      ['Celular', g.celularDestino],
      ['Ciudad', g.ciudadDestino],
      ['Departamento', g.departamentoDestino],
      ['Dirección', g.direccion, 'full'],
      ['Contenido', g.contenido, 'full'],
    ],
  },
  {
    title: 'Remitente',
    icon: 'fa-store',
    items: [
      ['Nombre', g.nombre],
      ['Documento', g.numeroDocumento],
      ['Empresa', g.empresa, 'full'],
    ],
  },
];

export function DetailModal({ shipment, onClose }: { shipment: Shipment | null; onClose: () => void }) {
  const badge = shipment ? BADGES[shipment.estado] : null;
  return (
    <Modal id="modalDetalle" open={shipment !== null} label="Detalle de guía" onClose={onClose}>
      {shipment && badge && (
        <>
          <div className="modal-header">
            <div className="modal-kicker">Detalle de guía</div>
            <h2>{shipment.guiaTransportadora || 'Sin guía'}</h2>
            <div className="modal-estado" style={{ background: badge.background, color: badge.color }}>
              {statusLabel(shipment)}
            </div>
          </div>
          <div className="modal-body">
            {sections(shipment).map((section) => (
              <div className="modal-section" key={section.title}>
                <div className="modal-section-title">
                  <i className={`fas ${section.icon}`} /> {section.title}
                </div>
                <div className="grid">
                  {section.items.map(([label, value, variant]) => (
                    <div className={`item${variant ? ` ${variant}` : ''}`} key={label}>
                      <label>{label}</label>
                      <span>{value || '—'}</span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </Modal>
  );
}
