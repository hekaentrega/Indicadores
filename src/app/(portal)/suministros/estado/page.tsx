import type { Metadata } from 'next';
import { RequestStatus } from '@/features/portal/RequestStatus';
import { pageTitle } from '@/features/portal/routes';

export const metadata: Metadata = { title: pageTitle('supplies') };

export default function SupplyStatusPage() {
  return <RequestStatus kind="supplies" />;
}
