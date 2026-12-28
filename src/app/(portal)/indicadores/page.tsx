import type { Metadata } from 'next';
import { IndicatorsView } from '@/features/portal/views';
import { pageTitle } from '@/features/portal/routes';

export const metadata: Metadata = { title: pageTitle('indicators') };

export default function IndicatorsPage() {
  return <IndicatorsView />;
}
