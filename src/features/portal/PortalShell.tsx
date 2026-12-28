'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { useShell } from '@/components/AppShell';
import { Brand } from '@/components/Brand';
import { Modal } from '@/components/Modal';
import { api, portal, type Location, type Session } from '@/lib/api';
import { ROUTES } from './routes';

interface PortalData {
  session: Session;
  locations: Location[] | null;
}

const PortalContext = createContext<PortalData | null>(null);

export function usePortal(): PortalData {
  const data = useContext(PortalContext);
  if (!data) throw new Error('Falta PortalShell');
  return data;
}

/** Barra lateral y datos de la cuenta; permanecen mientras cambia la página. */
export function PortalShell({ session, children }: { session: Session; children: ReactNode }) {
  const pathname = usePathname();
  const { showToast, openScore } = useShell();
  const [locations, setLocations] = useState<Location[] | null>(null);
  const [notices, setNotices] = useState<string[]>([]);
  const [notice, setNotice] = useState(0);
  const [dismissed, setDismissed] = useState(false);
  const showNotices = pathname === ROUTES.pickup.path && notices.length > 0 && !dismissed;
  const closeNotices = useCallback(() => setDismissed(true), []);
  const resetNotices = () => {
    setNotice(0);
    setDismissed(false);
  };

  useEffect(() => {
    let alive = true;
    portal
      .profile()
      .then((p) => {
        if (!alive) return;
        setLocations(p.ok ? p.locations : []);
        if (!p.ok) showToast(p.error, 'error');
      })
      .catch(() => alive && (setLocations([]), showToast('No se pudieron consultar tus direcciones', 'error')));
    portal
      .notices()
      .then((n) => alive && n.ok && setNotices(n.imagenes))
      .catch(() => {});
    return () => void (alive = false);
  }, [showToast]);

  async function exit() {
    // Recarga completa para no dejar datos de la cuenta en memoria.
    await api.logout().catch(() => {});
    window.location.replace('/');
  }

  return (
    <PortalContext.Provider value={{ session, locations }}>
      <div className="portal">
        <nav className="portal-nav">
          <div className="brand">
            <Brand />
          </div>
          {Object.values(ROUTES).map(({ path, icon, label }) => (
            <Link key={path} href={path} aria-current={pathname === path ? 'page' : undefined} onClick={resetNotices}>
              <i className={`fas ${icon}`} /> {label}
            </Link>
          ))}
          <button type="button" onClick={() => openScore(session)}>
            <i className="fas fa-chart-line" /> Score del Cliente
          </button>
          <button type="button" onClick={exit}>
            <i className="fas fa-right-from-bracket" /> Salir
          </button>
        </nav>
        <main className="portal-main">
          <div className="page-transition" key={pathname}>
            {children}
          </div>
        </main>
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
    </PortalContext.Provider>
  );
}
