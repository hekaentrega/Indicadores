export type Json = Record<string, unknown>;

export const obj = (value: unknown): Json =>
  typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Json) : {};

export const text = (value: unknown): string =>
  typeof value === 'string' || typeof value === 'number' ? String(value).trim() : '';

export const num = (value: unknown): number => Number(value) || 0;

export const list = (value: unknown): Json[] => (Array.isArray(value) ? value.map(obj) : []);

export const fullName = (person: Json) => `${text(person.name)} ${text(person.last_name)}`.trim();
