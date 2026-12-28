export const ROUTES = {
  home: { path: '/inicio', icon: 'fa-house', label: 'Inicio' },
  pickup: { path: '/recogidas/solicitar', icon: 'fa-truck', label: 'Solicitar Recogida' },
  pickups: { path: '/recogidas/estado', icon: 'fa-clock-rotate-left', label: 'Estado Recogidas' },
  supply: { path: '/suministros/solicitar', icon: 'fa-box', label: 'Gestión Suministros' },
  supplies: { path: '/suministros/estado', icon: 'fa-boxes-stacked', label: 'Estado Suministros' },
  indicators: { path: '/indicadores', icon: 'fa-chart-column', label: 'Indicadores' },
} as const;

export const pageTitle = (key: keyof typeof ROUTES) => `${ROUTES[key].label} · Heka Entrega`;
