import { FormEvent, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { LockIcon } from '../components/Icons';
import { Alert, Button, Field, TextInput } from '../components/ui';
import type { User } from '../types';

export function ChangePasswordPage() {
  const { user, applySession } = useAuth();
  const nav = useNavigate();
  const [currentPassword, setCurrent] = useState('');
  const [newPassword, setNew] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [ok, setOk] = useState('');
  const [loading, setLoading] = useState(false);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setOk('');
    if (newPassword !== confirm) {
      setError('La nueva contraseña y la confirmación no coinciden');
      return;
    }
    setLoading(true);
    try {
      const res = await api<{ user: User; accessToken: string }>('/api/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      applySession(res);
      setOk('Contraseña actualizada correctamente.');
      setCurrent('');
      setNew('');
      setConfirm('');
      setTimeout(() => nav('/'), 800);
    } catch (err: any) {
      setError(err.message || 'No se pudo cambiar la contraseña');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-100 px-5 py-10">
      <div className="w-full max-w-md">
        <div className="card p-7 sm:p-8">
          <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-700">
            <LockIcon size={24} />
          </div>
          <h1 className="text-2xl font-bold text-brand-900">Cambiar contraseña</h1>
          <p className="mt-1.5 text-sm text-slate-600">
            {user?.mustChangePassword
              ? 'Debe cambiar la contraseña temporal antes de continuar.'
              : 'Actualice su contraseña de acceso.'}
          </p>

          <form onSubmit={onSubmit} className="mt-6 space-y-4">
            <Field label="Contraseña actual">
              <TextInput
                type="password"
                autoComplete="current-password"
                value={currentPassword}
                onChange={(e) => setCurrent(e.target.value)}
                placeholder="••••••••"
                required
              />
            </Field>
            <Field label="Nueva contraseña" hint="Mínimo 6 caracteres.">
              <TextInput
                type="password"
                autoComplete="new-password"
                minLength={6}
                value={newPassword}
                onChange={(e) => setNew(e.target.value)}
                placeholder="••••••••"
                required
              />
            </Field>
            <Field label="Confirmar nueva contraseña">
              <TextInput
                type="password"
                autoComplete="new-password"
                minLength={6}
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                placeholder="••••••••"
                required
              />
            </Field>

            {error && <Alert tone="red">{error}</Alert>}
            {ok && <Alert tone="green">{ok}</Alert>}

            <Button type="submit" size="lg" loading={loading} className="w-full">
              {loading ? 'Guardando...' : 'Guardar contraseña'}
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}
