import { percent } from './shipments';

export function phoneVariants(phone: string): string[] {
  const d = phone.replace(/\D/g, '');
  const variants = [d];
  if (d.length >= 10) variants.push(d.slice(-10));
  if (d.length === 10) variants.push(`57${d}`);
  if (d.startsWith('57') && d.length > 10) variants.push(d.slice(2));
  return [...new Set(variants.filter(Boolean))];
}

/** Clasificación propia del score (por palabras contenidas), la misma que usaba el backend anterior. */
function outcome(status: string): 'exitosa' | 'devuelta' | 'oficina' | 'proceso' {
  const s = status.trim().toLowerCase();
  const has = (...words: string[]) => words.some((w) => s.includes(w));
  if (has('exitosa', 'entregado', 'entregada')) return 'exitosa';
  if (has('devuelto', 'devolución', 'devolucion')) return 'devuelta';
  if (has('oficina', 'reclamar')) return 'oficina';
  return 'proceso';
}

const round1 = (n: number) => Math.round(n * 10) / 10;

const NO_HISTORY =
  'No encontramos entregas ni devoluciones previas con este número. Es un destinatario sin historial registrado: te recomendamos confirmar teléfono, dirección y disponibilidad antes del primer envío.';

function advice(score: number, total: number, ok: number, back: number, te: number, td: number) {
  if (score >= 88)
    return { nivel: 'Excelente', color: '#22ff88', decision: 'SÍ ENVIAR', recomendacion: `Grandes posibilidades de entrega exitosa. De ${total} envíos concluidos, ${ok} fueron exitosos (${te}%). ${back > 0 ? `Solo ${back} devolución(es). ` : 'Sin devoluciones registradas. '}El historial disponible es muy sólido. Puedes despachar con confianza (incluso contraentrega), siempre validando dirección y contacto.` };
  if (score >= 72)
    return { nivel: 'Bueno', color: '#a3e635', decision: 'SÍ ENVIAR', recomendacion: `Buenas posibilidades de entrega exitosa. Historial positivo: ${ok} entregas exitosas de ${total} (${te}%). ${back > 0 ? `Hay ${back} devolución(es); no es preocupante, pero confirma que la dirección esté actualizada. ` : ''}Recomendamos enviar con normalidad.` };
  if (score >= 52)
    return { nivel: 'Regular', color: '#ffb020', decision: 'ENVIAR CON PRECAUCIÓN', recomendacion: `Posibilidades moderadas. De ${total} envíos concluidos, ${ok} exitosos (${te}%) y ${back} devoluciones (${td}%). Sí puedes enviar, pero confirma el pedido por WhatsApp o llamada y verifica la dirección. ${td >= 25 ? 'Evalúa evitar solo contraentrega. ' : 'Mantén seguimiento cercano. '}` };
  if (score >= 32)
    return { nivel: 'Riesgo', color: '#ff9f1c', decision: 'NO RECOMENDADO', recomendacion: `Bajas posibilidades de entrega exitosa. Tasa de devolución del ${td}% (${back} de ${total}) y solo ${te}% de éxitos. Si decides enviar: confirma con el destinatario, exige pago anticipado o evita contraentrega y verifica que dirección y celular sigan vigentes.` };
  return { nivel: 'Alto riesgo', color: '#ff5078', decision: 'NO ENVIAR', recomendacion: `Muy bajas posibilidades de entrega exitosa. De ${total} envíos concluidos, ${back} terminaron en devolución (${td}%) y apenas ${ok} fueron exitosos. Alto riesgo de pérdida de flete y mercancía. Mejor no despachar hasta confirmar identidad, dirección y forma de pago segura (preferible anticipado).` };
}

export function computeScore(statuses: string[]) {
  const counts = { exitosa: 0, devuelta: 0, oficina: 0, proceso: 0 };
  for (const status of statuses) counts[outcome(status)]++;
  const { exitosa: ok, devuelta: back } = counts;
  const total = ok + back;
  const successRate = percent(ok, total);
  const returnRate = percent(back, total);
  const te = round1(successRate);
  const td = round1(returnRate);
  const base = { totalEnvios: total, exitosas: ok, devueltas: back, enProceso: counts.proceso, oficina: counts.oficina, tasaExito: te, tasaDev: td };
  if (!total) return { ...base, score: 0, nivel: 'Sin historial', color: '#94a3b8', decision: 'SIN DATOS', recomendacion: NO_HISTORY };

  let score = successRate * 0.8 + (100 - returnRate) * 0.2;
  score -= returnRate >= 50 ? 25 : returnRate >= 35 ? 15 : returnRate >= 20 ? 8 : 0;
  if (total >= 5 && successRate >= 90) score += 3;
  else if (total >= 3 && successRate >= 95) score += 2;
  score = round1(Math.max(0, Math.min(100, score)));

  const result = advice(score, total, ok, back, te, td);
  if (total === 1)
    result.recomendacion = `Solo hay 1 envío concluido con este destinatario. La muestra es muy pequeña. ${ok === 1 ? 'Ese envío fue exitoso, pero conviene confirmar datos antes de repetir. ' : 'Ese único envío fue una devolución: valida bien antes de volver a enviar. '}${result.recomendacion}`;
  else if (total === 2)
    result.recomendacion = `Solo 2 envíos concluidos en el historial: úsalo como referencia, no como certeza. ${result.recomendacion}`;
  return { ...base, score, ...result };
}
