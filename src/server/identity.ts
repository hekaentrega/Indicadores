import { fullName, text, type Json } from './values';

export interface Identity {
  cedula: string;
  nombre: string;
  telefono: string;
  center: string;
}

/**
 * Lee la cédula del registro del propio usuario y comprueba que sea de la cuenta que entró
 * (por correo y, si el registro no trae correo, por id). Devuelve un código de motivo si no se puede.
 */
export function readIdentity(record: Json, email: string, userId: string): Identity | { reason: string } {
  const lower = (v: unknown) => text(v).toLowerCase();
  const emails = [record.email, record.email_corp].map(lower).filter(Boolean);
  if (emails.length) {
    if (!emails.includes(email.toLowerCase())) return { reason: 'user_correo_no_coincide' };
  } else if (![record._id, record.id, record.userId, record.user_id].map(text).includes(userId)) {
    return { reason: 'user_id_no_coincide' };
  }
  const cedula = text(record.document) || text(record.document_number) || text(record.cedula);
  if (!cedula) return { reason: 'user_sin_documento' };
  return {
    cedula,
    nombre: fullName(record) || text(record.company_name),
    telefono: text(record.phone) || text(record.alternative_phone),
    center: text(record.company_name_id),
  };
}
