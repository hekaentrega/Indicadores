import { percent, rankCities, type CityStats, type Shipment } from '@/domain/shipments';

const VIEWS = [
  { key: 'exitosas', other: 'devueltas', id: 'ciudadesExito', icon: 'fa-trophy', color: '#22ff88', title: 'Ciudades con más Entregas Exitosas', noun: 'exitosas', otherNoun: 'devoluciones', empty: 'Sin entregas exitosas en el filtro actual' },
  { key: 'devueltas', other: 'exitosas', id: 'ciudadesBajo', icon: 'fa-undo', color: '#ff5078', title: 'Ciudades con más Devoluciones', noun: 'devoluciones', otherNoun: 'exitosas', empty: 'Sin devoluciones en el filtro actual' },
] as const;

function Row({ city, view, max }: { city: CityStats; view: (typeof VIEWS)[number]; max: number }) {
  const value = city[view.key];
  return (
    <div style={{ marginBottom: 12, paddingBottom: 10, borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
        <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{city.ciudad}</span>
        <span style={{ fontFamily: "'Orbitron',sans-serif", fontSize: '0.95rem', color: view.color }}>{value}</span>
      </div>
      <div style={{ height: 6, background: 'rgba(255,255,255,0.06)', borderRadius: 4, overflow: 'hidden' }}>
        <div style={{ height: '100%', width: `${percent(value, max).toFixed(0)}%`, background: view.color, borderRadius: 4 }} />
      </div>
      <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: 3 }}>
        {value} {view.noun} de {city.total} · tasa {percent(value, city.total).toFixed(1)}%
        {city[view.other] ? ` · ${city[view.other]} ${view.otherNoun}` : ''}
      </div>
    </div>
  );
}

export function CityRanking({ shipments }: { shipments: Shipment[] }) {
  return (
    <div className="charts-grid" style={{ marginBottom: 22 }}>
      {VIEWS.map((view) => {
        const cities = rankCities(shipments, view.key);
        return (
          <div className="chart-card" key={view.key}>
            <h3>
              <i className={`fas ${view.icon}`} style={{ color: view.color }} /> {view.title}
            </h3>
            <div id={view.id} style={{ fontSize: '0.85rem', maxHeight: 280, overflowY: 'auto' }}>
              {cities.length ? (
                cities.map((city) => <Row key={city.ciudad} city={city} view={view} max={cities[0]![view.key]} />)
              ) : (
                <p style={{ color: 'var(--text-muted)' }}>{view.empty}</p>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
