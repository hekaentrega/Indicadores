import { obj, text, type Json } from './values';

/** Solo guías cuyo remitente es exactamente la cédula de la sesión; sin documento no se atribuyen. */
export const isOwnGuide = (row: Json, cedula: string) => text(obj(row.seller).document) === cedula;

/** Centro de costo del registro que es la misma cuenta que entró, no otra con igual documento. */
export function ownCenter(users: Json[], userId: string): string {
  const own = users.find((u) => [u._id, u.id, u.userId, u.user_id].map(text).includes(userId));
  return userId ? text(own?.company_name_id) : '';
}
