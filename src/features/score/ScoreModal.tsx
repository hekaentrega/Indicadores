'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Modal } from '@/components/Modal';
import { Robot, useFeedback } from '@/components/Robot';
import { digits, validateScore, type ScoreField, type ScoreForm } from '@/domain/validation';
import { api, type ScoreResult, type Session } from '@/lib/api';
import { ScoreView } from './ScoreView';

const FIELDS: { name: ScoreField; label: string; placeholder: string; maxLength: number; numeric?: boolean }[] = [
  { name: 'nombre', label: 'Tu nombre', placeholder: 'Ej: Juan Pérez', maxLength: 60 },
  { name: 'celular', label: 'Tu celular (10 dígitos)', placeholder: 'Ej: 3001234567', maxLength: 10, numeric: true },
  { name: 'telefono', label: 'Celular del destinatario a consultar', placeholder: 'Ej: 3001234567', maxLength: 10, numeric: true },
];

export function ScoreModal({ open, session, onClose }: { open: boolean; session: Session | null; onClose: () => void }) {
  const logged = Boolean(session?.cedula && session.nombre);
  const [form, setForm] = useState<ScoreForm>({
    nombre: logged ? session!.nombre : '',
    celular: logged ? digits(session!.telefono).slice(0, 10) : '',
    telefono: '',
  });
  const [result, setResult] = useState<ScoreResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useFeedback();
  const inputs = useRef<Partial<Record<ScoreField, HTMLInputElement | null>>>({});
  const reveal = useRef<number>(undefined);

  useEffect(() => () => window.clearTimeout(reveal.current), []);
  useEffect(() => {
    if (!open) return;
    const focus = window.setTimeout(() => inputs.current[logged ? 'telefono' : 'nombre']?.focus(), 200);
    return () => window.clearTimeout(focus);
  }, [open, logged]);

  const fail = (title: string, message: string) => setFeedback({ type: 'error', title, message });

  async function calculate(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    const problem = validateScore(form, logged);
    if (problem) {
      fail(problem.title, problem.message);
      inputs.current[problem.field]?.focus();
      return;
    }
    setBusy(true);
    setFeedback({ type: 'ok', title: 'Buscando…', message: 'Consultando historial del destinatario.' });
    try {
      const data = await api.score(digits(form.telefono), form.nombre.trim(), digits(form.celular), session?.sessionToken);
      if (!data.ok) return fail('No se pudo calcular', data.error || 'Error al consultar el score.');
      if (!data.totalEnvios)
        return fail('Sin historial', 'No se encontraron entregas ni devoluciones para este teléfono. Verifica el número e intenta de nuevo.');
      setFeedback({ type: 'ok', title: '¡Cliente encontrado!', message: 'Historial localizado. Mostrando análisis de score…' });
      reveal.current = window.setTimeout(() => {
        setResult(data);
        setFeedback(null);
      }, 700);
    } catch {
      fail('Error de conexión', 'No se pudo consultar. Intenta de nuevo.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal id="modalScore" open={open} label="Score del Cliente" onClose={onClose} boxClassName={`score-modal${result ? ' result-wide' : ''}`}>
      <div className="modal-header">
        <div className="modal-kicker">Inteligencia comercial</div>
        <h2>Score del Cliente</h2>
      </div>
      <div className="modal-body">
        {result ? (
          <ScoreView result={result} onAgain={() => setResult(null)} />
        ) : (
          <div className="score-robot-wrap">
            <Robot feedback={feedback} onDismiss={() => setFeedback(null)} className="score-robot" />
            <form className="score-form-fields" onSubmit={calculate} noValidate>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', marginBottom: 14 }}>
                {logged ? (
                  <>
                    Ingresa el <strong>celular del destinatario</strong> para consultar su score. Tu información se
                    registra automáticamente.
                  </>
                ) : (
                  <>
                    Para consultar el score, necesitamos tu <strong>nombre</strong> y tu <strong>celular</strong>. Así
                    validamos que eres tú antes de analizar al destinatario.
                  </>
                )}
              </p>
              {FIELDS.filter((f) => !logged || f.name === 'telefono').map((field) => (
                <div className="form-group" key={field.name}>
                  <label htmlFor={`score-${field.name}`}>{field.label}</label>
                  <input
                    id={`score-${field.name}`}
                    ref={(el) => void (inputs.current[field.name] = el)}
                    type="text"
                    inputMode={field.numeric ? 'numeric' : 'text'}
                    placeholder={field.placeholder}
                    maxLength={field.maxLength}
                    value={form[field.name]}
                    onChange={(e) =>
                      setForm({ ...form, [field.name]: field.numeric ? digits(e.target.value) : e.target.value })
                    }
                  />
                </div>
              ))}
              <button className="btn-primary" type="submit" disabled={busy} style={{ marginTop: 16 }}>
                <i className={`fas ${busy ? 'fa-spinner fa-spin' : 'fa-bolt'}`} /> {busy ? 'Analizando…' : 'CALCULAR SCORE'}
              </button>
            </form>
          </div>
        )}
      </div>
    </Modal>
  );
}
