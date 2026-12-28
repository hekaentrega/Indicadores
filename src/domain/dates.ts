const bogota = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Bogota',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** Fecha AAAA-MM-DD en hora de Colombia. */
export function bogotaDay(date: Date): string {
  return Number.isNaN(date.getTime()) ? '' : bogota.format(date);
}

/** Día de una guía: del instante ISO si existe; si no, de la fecha AAAA-MM-DD o DD/MM/AAAA. */
export function shipmentDay(fechaISO: string, fecha: string): string {
  if (fechaISO) return bogotaDay(new Date(fechaISO));
  const [day, month, year] = fecha.split('/');
  if (day && month && year) return `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
  return fecha.slice(0, 10);
}
