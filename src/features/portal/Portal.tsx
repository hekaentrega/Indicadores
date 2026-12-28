'use client';

import { useCallback, useEffect, useState } from 'react';
import { Brand } from '@/components/Brand';
import { Modal } from '@/components/Modal';
import type { ShowToast } from '@/components/toast';
import { portal, type Location, type Session } from '@/lib/api';
import { Indicators } from './Indicators';
import { RequestForm } from './RequestForm';
import { RequestStatus } from './RequestStatus';
import { Welcome } from './Welcome';

const SECTIONS = [
  ['home', 'fa-house', 'Inicio'],
  ['pickup', 'fa-truck', 'Solicitar Recogida'],
  ['pickups', 'fa-clock-rotate-left', 'Estado Recogidas'],
  ['supply', 'fa-box', 'Gestión Suministros'],
  ['supplies', 'fa-boxes-stacked', 'Estado Suministros'],
  ['indicators', 'fa-chart-column', 'Indicadores'],
] as const;
type Section = (typeof SECTIONS)[number][0];

interface Props {
  session: Session;
  onScore: () => void;
  onExit: () => void;
  showToast: ShowToast;
}

export function Portal({ session, onScore, onExit, showToast }: Props) {
  const [section, setSection] = useState<Section>('home');
  const [locations, setLocations] = useState<Location[] | null>(null);
  const [notices, setNotices] = useState<string[]>([]);
  const [notice, setNotice] = useState(0);
  const [showNotices, setShowNotices] = useState(false);
  const closeNotices = useCallback(() => setShowNotices(false), []);
  const open = (next: Section) => {
    setSection(next);
    if (next === 'pickup' && notices.length) {
      setNotice(0);
      setShowNotices(true);
    }
  };

  useEffect(() => {
    let alive = true;
    portal
      .profile(session)
      .then((p) => {
        if (!alive) return;
        setLocations(p.ok ? p.locations : []);
        if (!p.ok) showToast(p.error, 'error');
      })
      .catch(() => alive && (setLocations([]), showToast('No se pudieron consultar tus direcciones', 'error')));
    portal
      .notices(session)
      .then((n) => alive && n.ok && setNotices(n.imagenes))
      .catch(() => {});
    return () => void (alive = false);
  }, [session, showToast]);

  return (
    <div className="portal">
      <nav className="portal-nav">
        <div className="brand">
          <Brand />
        </div>
        {SECTIONS.map(([key, icon, label]) => (
          <button key={key} type="button" aria-current={section === key ? 'page' : undefined} onClick={() => open(key)}>
            <i className={`fas ${icon}`} /> {label}
          </button>
        ))}
        <button type="button" onClick={onScore}>
          <i className="fas fa-chart-line" /> Score del Cliente
        </button>
        <button type="button" onClick={onExit}>
          <i className="fas fa-right-from-bracket" /> Salir
        </button>
      </nav>
      <div className="portal-main">
        {section === 'home' && <Welcome />}
        {(section === 'pickup' || section === 'supply') && (
          <RequestForm key={section} kind={section} session={session} locations={locations} showToast={showToast} />
        )}
        {(section === 'pickups' || section === 'supplies') && <RequestStatus key={section} kind={section} session={session} />}
        {section === 'indicators' && <Indicators session={session} onScore={onScore} showToast={showToast} />}
      </div>
      <Modal id="modalNotices" open={showNotices} label="Información importante" onClose={closeNotices}>
        <div className="modal-header">
          <h2>Información Importante</h2>
        </div>
        <div className="modal-body">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {notices[notice] && <img className="portal-notice" src={notices[notice]} alt="Notificación" />}
          <button
            className="btn-primary"
            type="button"
            onClick={() => (notice < notices.length - 1 ? setNotice(notice + 1) : closeNotices())}
          >
            {notice < notices.length - 1 ? 'Siguiente' : 'Cerrar'}
          </button>
        </div>
      </Modal>
    </div>
  );
}
