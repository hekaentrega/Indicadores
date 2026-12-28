'use client';

import { Chart, type ChartConfiguration, registerables } from 'chart.js';
import { useEffect, useMemo, useRef } from 'react';
import { byDay, countBy, shortMoney, type Shipment } from '@/domain/shipments';
import { STATUS_ORDER, type Status } from '@/domain/status';

Chart.register(...registerables);

const INK = '#d4b888';
const GRID = 'rgba(255,176,32,0.06)';
const CARRIER_COLORS: Record<string, string> = {
  INTERRAPIDISIMO: '#1e40af',
  SERVIENTREGA: '#16a34a',
  HEKA: '#d97706',
  ENVIA: '#e11d48',
  TCC: '#dc2626',
};
const FALLBACK = ['#6366f1', '#8b5cf6', '#06b6d4', '#f59e0b', '#84cc16'];
const STATUS_COLORS: Record<Status, string> = {
  'Entrega Exitosa': '#22ff88',
  'En Proceso': '#e8a838',
  'Para Reclamar en Oficina': '#ff9f1c',
  Indemnización: '#a855f7',
  'Devuelto al Remitente': '#ff5078',
};

function ChartCard({ icon, title, config, full }: { icon: string; title: string; config: ChartConfiguration; full?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!ref.current) return;
    const chart = new Chart(ref.current, config);
    return () => chart.destroy();
  }, [config]);

  return (
    <div className={`chart-card${full ? ' full' : ''}`}>
      <h3>
        <i className={`fas ${icon}`} /> {title}
      </h3>
      <canvas ref={ref} role="img" aria-label={title} />
    </div>
  );
}

function buildConfigs(shipments: Shipment[]) {
  const carriers = countBy(shipments, (g) => g.transportadora || 'SIN DATO');
  const statusCounts = new Map(countBy(shipments, (g) => g.estado));
  const statuses = STATUS_ORDER.filter((s) => statusCounts.has(s));
  const cities = countBy(shipments, (g) => g.ciudadDestino || 'Sin ciudad').slice(0, 8);
  const days = byDay(shipments);
  const recent = days.slice(-15);
  const x = { ticks: { color: INK }, grid: { display: false } };
  const y = { ticks: { color: INK }, grid: { color: GRID } };
  const noLegend = { legend: { display: false } };

  const transportadoras: ChartConfiguration<'doughnut'> = {
    type: 'doughnut',
    data: {
      labels: carriers.map(([label]) => label),
      datasets: [
        {
          data: carriers.map(([, n]) => n),
          backgroundColor: carriers.map(([label], i) => CARRIER_COLORS[label] ?? FALLBACK[i % FALLBACK.length]!),
          borderWidth: 0,
          hoverOffset: 8,
        },
      ],
    },
    options: {
      responsive: true,
      plugins: { legend: { position: 'right', labels: { color: INK, font: { size: 11 }, boxWidth: 12 } } },
      animation: { animateRotate: true, duration: 900 },
    },
  };

  const estados: ChartConfiguration<'bar'> = {
    type: 'bar',
    data: {
      labels: [...statuses],
      datasets: [
        {
          data: statuses.map((s) => statusCounts.get(s) ?? 0),
          backgroundColor: statuses.map((s) => STATUS_COLORS[s]),
          borderRadius: 6,
          borderSkipped: false,
        },
      ],
    },
    options: {
      indexAxis: 'y',
      responsive: true,
      plugins: noLegend,
      scales: { x: y, y: { ticks: { color: INK, font: { size: 11 } }, grid: { display: false } } },
      animation: { duration: 800 },
    },
  };

  const ciudades: ChartConfiguration<'bar'> = {
    type: 'bar',
    data: {
      labels: cities.map(([label]) => label),
      datasets: [
        { data: cities.map(([, n]) => n), backgroundColor: 'rgba(255, 176, 32, 0.55)', borderColor: '#ffb020', borderWidth: 1, borderRadius: 6 },
      ],
    },
    options: {
      responsive: true,
      plugins: noLegend,
      scales: { x: { ...x, ticks: { color: INK, maxRotation: 45 } }, y },
      animation: { duration: 850 },
    },
  };

  const tendencia: ChartConfiguration<'line'> = {
    type: 'line',
    data: {
      labels: days.map((d) => d.date.slice(5)),
      datasets: [
        {
          label: 'Guías',
          data: days.map((d) => d.guias),
          borderColor: '#ffb020',
          backgroundColor: 'rgba(255, 176, 32, 0.12)',
          fill: true,
          tension: 0.35,
          pointRadius: 3,
          pointBackgroundColor: '#ffb020',
          pointHoverRadius: 6,
        },
      ],
    },
    options: {
      responsive: true,
      plugins: noLegend,
      scales: { x: { ...x, ticks: { color: INK, maxTicksLimit: 12 } }, y: { ...y, beginAtZero: true } },
      animation: { duration: 900 },
    },
  };

  const finanzas: ChartConfiguration<'bar'> = {
    type: 'bar',
    data: {
      labels: recent.map((d) => d.date.slice(5)),
      datasets: [
        { label: 'Recaudo', data: recent.map((d) => d.recaudo), backgroundColor: 'rgba(34, 255, 136, 0.55)', borderRadius: 4 },
        { label: 'Costo Envío', data: recent.map((d) => d.costo), backgroundColor: 'rgba(232, 168, 56, 0.55)', borderRadius: 4 },
      ],
    },
    options: {
      responsive: true,
      plugins: { legend: { labels: { color: INK } } },
      scales: { x, y: { ticks: { color: INK, callback: (v) => shortMoney(Number(v)) }, grid: { color: GRID } } },
      animation: { duration: 900 },
    },
  };

  // Chart.js tipa cada gráfico por su tipo; la tarjeta acepta cualquiera.
  return { transportadoras, estados, ciudades, tendencia, finanzas } as unknown as Record<
    'transportadoras' | 'estados' | 'ciudades' | 'tendencia' | 'finanzas',
    ChartConfiguration
  >;
}

export function Charts({ shipments }: { shipments: Shipment[] }) {
  const configs = useMemo(() => buildConfigs(shipments), [shipments]);
  return (
    <div className="charts-grid">
      <ChartCard icon="fa-truck" title="Transportadoras" config={configs.transportadoras} />
      <ChartCard icon="fa-chart-pie" title="Estados" config={configs.estados} />
      <ChartCard icon="fa-map-marker-alt" title="Top Ciudades Destino" config={configs.ciudades} />
      <ChartCard icon="fa-calendar-alt" title="Tendencia Diaria" config={configs.tendencia} />
      <ChartCard icon="fa-coins" title="Recaudo vs Costo Envío (últimos 15 días)" config={configs.finanzas} full />
    </div>
  );
}
