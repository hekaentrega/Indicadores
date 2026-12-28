export interface Problem {
  title: string;
  message: string;
  toast: string;
}

export interface SearchForm {
  usuario: string;
  clave: string;
  inicio: string;
  fin: string;
}

const problem = (title: string, message: string, toast: string): Problem => ({ title, message, toast });

export function validateLogin({ usuario, clave }: Pick<SearchForm, 'usuario' | 'clave'>): Problem | null {
  if (!usuario.trim()) return problem('Usuario requerido', 'Ingresa tu usuario de Heka.', 'Ingresa tu usuario');
  if (!clave) return problem('Clave requerida', 'Ingresa tu clave.', 'Ingresa tu clave');
  return null;
}

export function validateSearch({ usuario, clave, inicio, fin }: SearchForm, today: string): Problem | null {
  if (!usuario.trim()) return problem('Usuario requerido', 'Ingresa tu usuario de Heka.', 'Ingresa tu usuario');
  if (!clave) return problem('Clave requerida', 'Ingresa tu clave.', 'Ingresa tu clave');
  if (!inicio || !fin)
    return problem('Fechas requeridas', 'Selecciona fecha de inicio y fecha de fin.', 'Completa el rango de fechas');
  if (inicio > today)
    return problem('Fecha futura', 'La fecha de inicio no puede ser futura.', 'La fecha de inicio no puede ser futura');
  if (fin > today)
    return problem('Fecha futura', 'La fecha de fin no puede ser futura.', 'La fecha de fin no puede ser futura');
  if (inicio > fin)
    return problem(
      'Rango inválido',
      'La fecha de inicio no puede ser mayor que la fecha de fin.',
      'La fecha de inicio no puede ser mayor que la de fin',
    );
  return null;
}

export const digits = (value: string) => value.replace(/\D/g, '');

export interface ScoreForm {
  nombre: string;
  celular: string;
  telefono: string;
}

export type ScoreField = keyof ScoreForm;

export function validateScore(
  { nombre, celular, telefono }: ScoreForm,
  logged: boolean,
): { field: ScoreField; title: string; message: string } | null {
  if (!logged) {
    if (nombre.trim().length < 3)
      return { field: 'nombre', title: 'Nombre requerido', message: 'Ingresa tu nombre completo para continuar.' };
    if (digits(celular).length !== 10)
      return { field: 'celular', title: 'Celular inválido', message: 'Tu celular debe tener exactamente 10 dígitos.' };
    if (digits(celular) === digits(telefono))
      return {
        field: 'telefono',
        title: 'Números iguales',
        message: 'Tu celular y el del destinatario no pueden ser el mismo.',
      };
  }
  if (digits(telefono).length < 7)
    return {
      field: 'telefono',
      title: 'Teléfono del destinatario',
      message: 'Ingresa el celular del destinatario (mínimo 7 dígitos).',
    };
  return null;
}
