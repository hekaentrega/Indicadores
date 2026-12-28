import { createPool, type Pool, type RowDataPacket } from 'mysql2/promise';
import { optional, required } from './env';

let pool: Pool | undefined;

function db(): Pool {
  pool ??= createPool({
    host: optional('DB_HOST', '127.0.0.1'),
    port: Number(optional('DB_PORT', '3306')),
    database: required('DB_NAME'),
    user: required('DB_USER'),
    password: required('DB_PASSWORD'),
    connectionLimit: 5,
    connectTimeout: 10_000,
    charset: 'utf8mb4',
  });
  return pool;
}

/** Nombre de tabla o columna: solo letras, números y guion bajo (no admite parámetros en SQL). */
function identifier(envName: string, fallback: string): string {
  const name = optional(envName, fallback);
  if (!/^\w+$/.test(name)) throw new Error(`${envName} no es un nombre válido`);
  return `\`${name}\``;
}

export async function localHistory(variants: string[]): Promise<{ estado: string; nombreDest: string }[]> {
  const phone = [' ', '-', '+', '(', ')'].reduce(
    (sql, char) => `REPLACE(${sql},'${char}','')`,
    `TRIM(${identifier('DB_COL_PHONE', 'telefono_destinatario')})`,
  );
  const where = variants.map(() => `RIGHT(${phone}, ?) = ?`).join(' OR ');
  const [rows] = await db().query<RowDataPacket[]>(
    `SELECT ${identifier('DB_COL_STATUS', 'estado_gestion')} AS estado, ${identifier('DB_COL_NAME', 'nombre_destinatario')} AS nombre
     FROM ${identifier('DB_TABLE', 'Data_telefonos')} WHERE ${where} LIMIT 800`,
    variants.flatMap((v) => [v.length, v]),
  );
  return rows.map((r) => ({ estado: String(r.estado ?? '').trim(), nombreDest: String(r.nombre ?? '').trim() }));
}

export async function logScoreQuery(nombre: string, celular: string, telefono: string, ip: string): Promise<void> {
  await db().query('INSERT INTO score_consultas (nombre, celular, telefono_consultado, ip) VALUES (?, ?, ?, ?)', [nombre, celular, telefono, ip]);
}
