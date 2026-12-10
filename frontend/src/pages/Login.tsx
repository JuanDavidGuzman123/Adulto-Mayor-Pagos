import { FormEvent, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { CheckCircleIcon, LockIcon, ShieldIcon, UserIcon } from '../components/Icons';
import { Alert, Button, TextInput } from '../components/ui';

export function LoginPage() {
  const { login } = useAuth();
  const nav = useNavigate();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const user = await login(username, password);
      nav(user.mustChangePassword ? '/cambiar-contrasena' : '/');
    } catch (err: any) {
      setError(err.message || 'No se pudo iniciar sesión');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen bg-slate-100">
      {/* Panel de marca */}
      <div className="relative hidden w-1/2 flex-col justify-between overflow-hidden bg-brand-900 p-10 lg:flex xl:p-14">
        <div className="pointer-events-none absolute -right-24 -top-24 h-96 w-96 rounded-full bg-accent-600/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-32 -left-20 h-96 w-96 rounded-full bg-brand-600/30 blur-3xl" />

        <div className="relative flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/10 ring-1 ring-inset ring-white/20">
            <ShieldIcon size={24} />
          </div>
          <div className="leading-tight">
            <p className="text-xs font-medium uppercase tracking-widest text-slate-300">Programa</p>
            <p className="text-base font-bold text-white">Adulto Mayor</p>
          </div>
        </div>

        <div className="relative">
          <h1 className="max-w-md text-3xl font-bold leading-tight text-white xl:text-4xl">
            Consulta, valida y registra los pagos en un solo lugar.
          </h1>
          <p className="mt-4 max-w-md text-sm leading-relaxed text-slate-300">
            Herramienta para asesoras del programa: búsqueda por documento, verificación del reclamante y registro
            seguro del pago.
          </p>

          <ul className="mt-8 space-y-3">
            {[
              'Consulta rápida por número de documento',
              'Validación de beneficiario o apoderado',
              'Registro con control de pagos duplicados',
            ].map((item) => (
              <li key={item} className="flex items-start gap-3 text-sm text-slate-200">
                <CheckCircleIcon size={19} className="mt-0.5 shrink-0 text-accent-500" />
                {item}
              </li>
            ))}
          </ul>
        </div>

        <p className="relative text-xs text-slate-400">Acceso restringido a personal autorizado del programa.</p>
      </div>

      {/* Formulario */}
      <div className="flex w-full items-center justify-center px-5 py-10 lg:w-1/2">
        <div className="w-full max-w-md">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-900 text-white">
              <ShieldIcon size={22} />
            </div>
            <div className="leading-tight">
              <p className="text-[11px] font-medium uppercase tracking-wider text-slate-500">Programa</p>
              <p className="text-base font-bold text-brand-900">Adulto Mayor</p>
            </div>
          </div>

          <div className="card p-7 sm:p-8">
            <h2 className="text-2xl font-bold text-brand-900">Iniciar sesión</h2>
            <p className="mt-1.5 text-sm text-slate-600">Ingrese sus credenciales para continuar.</p>

            <form onSubmit={onSubmit} className="mt-6 space-y-4">
              <div>
                <label className="label" htmlFor="username">Usuario</label>
                <div className="relative">
                  <UserIcon size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <TextInput
                    id="username"
                    className="pl-11"
                    autoComplete="username"
                    placeholder="Nombre de usuario"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div>
                <label className="label" htmlFor="password">Contraseña</label>
                <div className="relative">
                  <LockIcon size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <TextInput
                    id="password"
                    type="password"
                    className="pl-11"
                    autoComplete="current-password"
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                </div>
              </div>

              {error && <Alert tone="red">{error}</Alert>}

              <Button type="submit" size="lg" loading={loading} className="w-full">
                {loading ? 'Ingresando...' : 'Ingresar'}
              </Button>
            </form>
          </div>

          <p className="mt-6 text-center text-sm text-slate-600">
            ¿Es asesora y no tiene cuenta?{' '}
            <Link to="/registro" className="font-semibold text-brand-700 hover:text-brand-900 hover:underline">
              Crear cuenta
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
