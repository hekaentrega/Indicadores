import { redirect } from 'next/navigation';
import { connection } from 'next/server';
import { LoginOverlay } from '@/features/auth/LoginOverlay';
import { currentAccount } from '@/server/account';

export default async function LoginPage() {
  // Se genera en cada visita para que los scripts lleven el nonce de la política de seguridad.
  await connection();
  if (await currentAccount()) redirect('/inicio');
  return <LoginOverlay />;
}
