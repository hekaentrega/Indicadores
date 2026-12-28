import { connection } from 'next/server';
import { App } from '@/components/App';

export default async function Page() {
  // Se genera en cada visita para que los scripts lleven el nonce de la política de seguridad.
  await connection();
  return <App />;
}
