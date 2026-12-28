import type { Metadata } from 'next';
import { Welcome } from '@/features/portal/Welcome';
import { pageTitle } from '@/features/portal/routes';

export const metadata: Metadata = { title: pageTitle('home') };

export default function HomePage() {
  return <Welcome />;
}
