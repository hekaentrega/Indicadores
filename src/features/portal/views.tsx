'use client';

/** Une cada página con los datos de la cuenta que mantiene el portal. */
import { useShell } from '@/components/AppShell';
import { Indicators } from './Indicators';
import { usePortal } from './PortalShell';
import { RequestForm } from './RequestForm';

export function RequestView({ kind }: { kind: 'pickup' | 'supply' }) {
  const { session, locations } = usePortal();
  const { showToast } = useShell();
  return <RequestForm key={kind} kind={kind} session={session} locations={locations} showToast={showToast} />;
}

export function IndicatorsView() {
  const { session } = usePortal();
  const { showToast, openScore } = useShell();
  return <Indicators onScore={() => openScore(session)} showToast={showToast} />;
}
