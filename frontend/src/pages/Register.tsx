import { FormEvent, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { ArrowLeftIcon, ShieldIcon } from '../components/Icons';
import { Alert, Button, Field, TextInput } from '../components/ui';

export function RegisterPage() {
  const { register } = useAuth();
  const nav = useNavigate();
  const [form, setForm] = useState({ fullName: '', document: '', username: '', password: '', confirmPassword: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const set = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }));

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (form.password !== form.confirmPassword) {
      setError('Las contraseñas no coinciden');
      return;
    }
    setLoading(true);
    try {
      await register(form);
      nav('/');
    } catch (err: any) {
      setError(err.message || 'No se pudo crear la cuenta');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-100">
      <div className="mx-auto flex min-h-screen w-full max-w-3xl flex-col justify-center px-5 py-10">
        <div className="mb-6 flex items-center justify-between">
          <Link to="/login" className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-brand-900">
            <ArrowLeftIcon size={18} /> Volver al inicio de sesión
          </Link>
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-900 text-white">
              <ShieldIcon size={19} />
            </div>
            <span className="text-sm font-bold text-brand-900">Adulto Mayor</span>
          </div>
        </div>

        <div className="card p-7 sm:p-9">
          <h1 className="text-2xl font-bold text-brand-900">Crear cuenta de asesora</h1>
          <p className="mt-1.5 text-sm text-slate-600">
            La cuenta se activa automáticamente y tendrá el rol de <span className="font-semibold text-slate-800">Asesora</span>.
          </p>

          <form onSubmit={onSubmit} className="mt-7 grid gap-5 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <Field label="Nombre completo">
                <TextInput value={form.fullName} onChange={(e) => set('fullName', e.target.value)} placeholder="Nombres y apellidos" required />
              </Field>
            </div>

            <Field label="Número de documento">
              <TextInput inputMode="numeric" value={form.document} onChange={(e) => set('document', e.target.value)} placeholder="Documento de identidad (opcional)" />
            </Field>

            <Field label="Nombre de usuario">
              <TextInput autoComplete="username" value={form.username} onChange={(e) => set('username', e.target.value)} placeholder="Para iniciar sesión" required />
            </Field>

            <Field label="Contraseña" hint="Mínimo 6 caracteres.">
              <TextInput type="password" autoComplete="new-password" minLength={6} value={form.password} onChange={(e) => set('password', e.target.value)} placeholder="••••••••" required />
            </Field>

            <Field label="Confirmar contraseña">
              <TextInput type="password" autoComplete="new-password" minLength={6} value={form.confirmPassword} onChange={(e) => set('confirmPassword', e.target.value)} placeholder="••••••••" required />
            </Field>

            {error && (
              <div className="sm:col-span-2">
                <Alert tone="red">{error}</Alert>
              </div>
            )}

            <div className="sm:col-span-2">
              <Button type="submit" size="lg" loading={loading} className="w-full">
                {loading ? 'Creando cuenta...' : 'Crear cuenta'}
              </Button>
            </div>
          </form>

          <p className="mt-6 text-center text-sm text-slate-600">
            ¿Ya tiene cuenta?{' '}
            <Link to="/login" className="font-semibold text-brand-700 hover:text-brand-900 hover:underline">Iniciar sesión</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
