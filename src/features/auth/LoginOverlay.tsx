'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { useShell } from '@/components/AppShell';
import { Brand } from '@/components/Brand';
import { Robot, useFeedback } from '@/components/Robot';
import { validateLogin } from '@/domain/validation';
import { api } from '@/lib/api';

const FIELDS = [
  { name: 'usuario', label: 'Usuario', type: 'text', placeholder: 'Tu usuario de Heka', autoComplete: 'username' },
  { name: 'clave', label: 'Clave', type: 'password', placeholder: 'Tu clave', autoComplete: 'current-password' },
] as const;

export function LoginOverlay() {
  const router = useRouter();
  const { showToast, openScore } = useShell();
  const [form, setForm] = useState({ usuario: '', clave: '' });
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useFeedback();
  const fail = (title: string, message: string) => setFeedback({ type: 'error', title, message });

  async function enter(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    const problem = validateLogin(form);
    if (problem) {
      fail(problem.title, problem.message);
      showToast(problem.toast, 'warn');
      return;
    }
    setBusy(true);
    setFeedback({ type: 'ok', title: 'Autenticando...', message: 'Validando usuario y clave en Heka.', persistent: true });
    try {
      const login = await api.login(form.usuario.trim(), form.clave);
      if (!login.ok) return fail('Credenciales inválidas', login.error || 'Usuario o clave incorrectos.');
      if (!login.cedula) return fail('Sin cédula', 'El usuario no tiene cédula asociada en Heka.');
      router.replace('/inicio');
    } catch {
      fail('Error de conexión', 'No se pudo conectar con Heka. Intenta de nuevo.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div id="searchOverlay">
      <div className="search-wrap">
        <Robot feedback={feedback} onDismiss={() => setFeedback(null)} />
        <form className="search-card" onSubmit={enter} noValidate>
          <h1>
            <Brand />
          </h1>
          <p className="subtitle">Ingresa con tu usuario de Heka</p>
          {FIELDS.map(({ name, label, ...input }) => (
            <div className="form-group" key={name}>
              <label htmlFor={name}>{label}</label>
              <input {...input} id={name} value={form[name]} onChange={(e) => setForm({ ...form, [name]: e.target.value })} />
            </div>
          ))}
          <button className="btn-primary" type="submit" disabled={busy}>
            <span className="shine" />
            HEKA INMERSIÓN
          </button>
          <button className="btn-score" type="button" onClick={() => openScore(null)}>
            <i className="fas fa-chart-line" /> Score del Cliente
          </button>
        </form>
      </div>
    </div>
  );
}
