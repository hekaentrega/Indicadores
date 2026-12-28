/** Secretos y configuración del servidor. Se leen de variables de entorno en cada uso; nunca llegan al navegador. */
export class ConfigError extends Error {}

export function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new ConfigError(`Falta la variable de entorno ${name}`);
  return value;
}

export const optional = (name: string, fallback = '') => process.env[name] || fallback;
