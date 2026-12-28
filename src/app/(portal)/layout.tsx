import { redirect } from 'next/navigation';
import type { ReactNode } from 'react';
import { PortalShell } from '@/features/portal/PortalShell';
import { currentAccount } from '@/server/account';

export default async function PortalLayout({ children }: { children: ReactNode }) {
  const account = await currentAccount();
  if (!account) redirect('/');
  const { cedula, nombre, telefono } = account;
  return <PortalShell session={{ cedula, nombre, telefono }}>{children}</PortalShell>;
}
