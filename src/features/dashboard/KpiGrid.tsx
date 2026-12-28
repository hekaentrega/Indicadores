import { percent, shortMoney, summarize, type Shipment } from '@/domain/shipments';

export function KpiGrid({ shipments }: { shipments: Shipment[] }) {
  const s = summarize(shipments);
  const rate = (n: number) => (s.total ? `${percent(n, s.total).toFixed(1)}%` : '0%');
  const kpis = [
    { icon: 'fa-box', color: '#ffb020', bg: 'rgba(255,176,32,0.12)', label: 'Total Guías', value: s.total.toLocaleString(), sub: 'en el rango' },
    { icon: 'fa-check-circle', color: '#22ff88', bg: 'rgba(34,255,136,0.12)', label: 'Entrega Exitosa', value: s.exitosas.toLocaleString(), sub: `${rate(s.exitosas)} tasa` },
    { icon: 'fa-spinner', color: '#e8a838', bg: 'rgba(232,168,56,0.12)', label: 'En Proceso', value: s.enProceso.toLocaleString(), sub: rate(s.enProceso) },
    { icon: 'fa-building', color: '#ff9f1c', bg: 'rgba(255,159,28,0.12)', label: 'Reclamar en Oficina', value: s.oficina.toLocaleString(), sub: rate(s.oficina) },
    { icon: 'fa-undo', color: '#ff5078', bg: 'rgba(255,80,120,0.12)', label: 'Devuelto al Remitente', value: s.devueltas.toLocaleString(), sub: rate(s.devueltas) },
    { icon: 'fa-truck', color: '#e89a20', bg: 'rgba(255,140,40,0.12)', label: 'Fletes', value: `$${shortMoney(s.fletes)}`, sub: `Recaudo $${shortMoney(s.recaudo)}` },
  ];

  return (
    <div className="kpi-grid">
      {kpis.map((k, i) => (
        <div className="kpi-card" key={k.label} style={{ animationDelay: `${i * 0.06}s` }}>
          <div className="icon" style={{ background: k.bg, color: k.color }}>
            <i className={`fas ${k.icon}`} />
          </div>
          <div className="label">{k.label}</div>
          <div className="value">{k.value}</div>
          <div className="sub">{k.sub}</div>
        </div>
      ))}
    </div>
  );
}
