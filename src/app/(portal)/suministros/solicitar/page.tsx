import type { Metadata } from 'next';
import { RequestView } from '@/features/portal/views';
import { pageTitle } from '@/features/portal/routes';

export const metadata: Metadata = { title: pageTitle('supply') };

export default function SupplyPage() {
  return <RequestView kind="supply" />;
}
