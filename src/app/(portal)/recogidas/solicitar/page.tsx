import type { Metadata } from 'next';
import { RequestView } from '@/features/portal/views';
import { pageTitle } from '@/features/portal/routes';

export const metadata: Metadata = { title: pageTitle('pickup') };

export default function PickupPage() {
  return <RequestView kind="pickup" />;
}
