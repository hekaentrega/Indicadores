import type { Metadata } from 'next';
import { RequestStatus } from '@/features/portal/RequestStatus';
import { pageTitle } from '@/features/portal/routes';

export const metadata: Metadata = { title: pageTitle('pickups') };

export default function PickupStatusPage() {
  return <RequestStatus kind="pickups" />;
}
