'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ShowToast } from '@/components/toast';
import type { SearchResult } from '@/features/auth/SearchOverlay';
import { EMPTY_FILTERS, applyFilters, filterOptions, type Filters, type Shipment } from '@/domain/shipments';
import { downloadExcel } from '@/lib/export';
import { Charts } from './Charts';
import { CityRanking } from './CityRanking';
import { DetailModal } from './DetailModal';
import { FiltersBar } from './FiltersBar';
import { KpiGrid } from './KpiGrid';
import { ReportModal } from './ReportModal';
import { ShipmentsTable } from './ShipmentsTable';

interface Props {
  result: SearchResult;
  onScore: () => void;
  onNewSearch: () => void;
  showToast: ShowToast;
}

export function Dashboard({ result, onScore, onNewSearch, showToast }: Props) {
  const initial: Filters = { ...EMPTY_FILTERS, inicio: result.inicio, fin: result.fin };
  const [draft, setDraft] = useState(initial);
  const [applied, setApplied] = useState(initial);
  const [detail, setDetail] = useState<Shipment | null>(null);
  const [reportOpen, setReportOpen] = useState(false);
  const searchTimer = useRef<number>(undefined);

  const options = useMemo(() => filterOptions(result.shipments), [result.shipments]);
  const shipments = useMemo(() => applyFilters(result.shipments, applied), [result.shipments, applied]);

  useEffect(() => () => window.clearTimeout(searchTimer.current), []);

  const change = (patch: Partial<Filters>) => {
    const next = { ...draft, ...patch };
    if (next.estado !== 'En Proceso') next.estadoOriginal = '';
    setDraft(next);
    if ('guia' in patch) {
      window.clearTimeout(searchTimer.current);
      searchTimer.current = window.setTimeout(() => setApplied(next), 280);
    }
  };

  const apply = (next: Filters) => {
    window.clearTimeout(searchTimer.current);
    setDraft(next);
    setApplied(next);
  };

  async function exportExcel() {
    if (!shipments.length) return showToast('No hay datos para exportar', 'warn');
    try {
      await downloadExcel(shipments);
      showToast('Excel descargado');
    } catch {
      showToast('No se pudo generar el Excel', 'error');
    }
  }

  const openReport = () =>
    shipments.length ? setReportOpen(true) : showToast('No hay datos filtrados para enviar', 'warn');

  const closeDetail = useCallback(() => setDetail(null), []);
  const closeReport = useCallback(() => setReportOpen(false), []);

  return (
    <>
      <main id="dashboard" className="visible">
        <header className="dash-header">
          <div>
            <div className="brand">HEKA · INDICADORES</div>
            <div className="meta">
              Centro: {result.centro} · {result.shipments.length} guías
            </div>
          </div>
          <div className="header-actions">
            <button className="btn-score-sm" type="button" title="Score del Cliente" onClick={onScore}>
              <i className="fas fa-chart-line" /> Score del Cliente
            </button>
            <button className="btn-icon" type="button" title="Exportar Excel" onClick={exportExcel}>
              <i className="fas fa-file-excel" />
            </button>
            <button className="btn-icon" type="button" title="Enviar por email" onClick={openReport}>
              <i className="fas fa-envelope" />
            </button>
            <button className="btn-icon" type="button" title="Nueva búsqueda" onClick={onNewSearch}>
              <i className="fas fa-search" />
            </button>
          </div>
        </header>
        <FiltersBar value={draft} options={options} onChange={change} onApply={() => apply(draft)} onReset={() => apply(initial)} />
        <KpiGrid shipments={shipments} />
        <Charts shipments={shipments} />
        <CityRanking shipments={shipments} />
        <ShipmentsTable shipments={shipments} onSelect={setDetail} />
      </main>
      <DetailModal shipment={detail} onClose={closeDetail} />
      {reportOpen && <ReportModal shipments={shipments} centro={result.centro} onClose={closeReport} showToast={showToast} />}
    </>
  );
}
