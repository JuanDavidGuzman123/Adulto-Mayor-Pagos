import { useEffect, useMemo, useState } from 'react';
import { api } from '../api/client';
import { Alert, Badge, Button, Card, EmptyState, Field, Modal, Spinner, TextInput } from '../components/ui';
import { LockIcon, SearchIcon, UsersIcon } from '../components/Icons';

type UserRow = {
  id: string;
  fullName: string;
  document: string;
  username: string;
  role: string;
  isActive: boolean;
  mustChangePassword: boolean;
  createdAt: string;
};

export function UsersPage() {
  const [rows, setRows] = useState<UserRow[]>([]);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [resetTarget, setResetTarget] = useState<UserRow | null>(null);
  const [tempPass, setTempPass] = useState('Temporal123*');
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      setRows(await api<UserRow[]>('/api/users'));
    } catch (e: any) {
      setError(e.message || 'No se pudieron cargar los usuarios');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (!needle) return rows;
    return rows.filter(
      (u) =>
        u.fullName.toLowerCase().includes(needle) ||
        u.username.toLowerCase().includes(needle) ||
        u.document.toLowerCase().includes(needle),
    );
  }, [rows, q]);

  const toggle = async (u: UserRow) => {
    setMsg('');
    setError('');
    try {
      await api(`/api/users/${u.id}/status`, { method: 'PATCH', body: JSON.stringify({ isActive: !u.isActive }) });
      setMsg(`Cuenta ${!u.isActive ? 'activada' : 'suspendida'}: ${u.username}`);
      await load();
    } catch (e: any) {
      setError(e.message);
    }
  };

  const openReset = (u: UserRow) => {
    setResetTarget(u);
    setTempPass('Temporal123*');
    setError('');
  };

  const confirmReset = async () => {
    if (!resetTarget) return;
    if (tempPass.trim().length < 6) {
      setError('La contraseña temporal debe tener al menos 6 caracteres.');
      return;
    }
    setSaving(true);
    setMsg('');
    setError('');
    try {
      await api(`/api/users/${resetTarget.id}/reset-password`, {
        method: 'PATCH',
        body: JSON.stringify({ temporaryPassword: tempPass.trim() }),
      });
      setMsg(`Contraseña temporal asignada a ${resetTarget.username}. Deberá cambiarla al ingresar.`);
      setResetTarget(null);
      await load();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-brand-900">Usuarios</h1>
        <p className="mt-1 text-sm text-slate-600">Gestión básica de cuentas: activar, suspender y restablecer contraseñas.</p>
      </div>

      {msg && <Alert tone="green">{msg}</Alert>}
      {error && !resetTarget && <Alert tone="red">{error}</Alert>}

      <Card className="p-4">
        <div className="relative">
          <SearchIcon size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <TextInput className="pl-10" placeholder="Buscar por nombre, usuario o documento" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
      </Card>

      <Card className="overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center gap-3 py-16 text-slate-500">
            <Spinner /> Cargando usuarios...
          </div>
        ) : filtered.length === 0 ? (
          <EmptyState icon={<UsersIcon size={24} />} title="Sin usuarios" description="No se encontraron cuentas con ese criterio." />
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                  <th className="px-4 py-3 font-semibold">Nombre</th>
                  <th className="px-4 py-3 font-semibold">Documento</th>
                  <th className="px-4 py-3 font-semibold">Usuario</th>
                  <th className="px-4 py-3 font-semibold">Rol</th>
                  <th className="px-4 py-3 font-semibold">Estado</th>
                  <th className="px-4 py-3 text-right font-semibold">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((u) => (
                  <tr key={u.id} className="transition hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-50 text-xs font-bold text-brand-800">
                          {u.fullName.split(' ').slice(0, 2).map((w) => w[0]).join('')}
                        </div>
                        <div>
                          <p className="font-semibold text-slate-800">{u.fullName}</p>
                          {u.mustChangePassword && <p className="text-xs font-medium text-amber-700">Clave temporal pendiente</p>}
                        </div>
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-slate-600">{u.document}</td>
                    <td className="px-4 py-3 text-slate-600">{u.username}</td>
                    <td className="px-4 py-3">
                      <Badge tone={u.role === 'ADMIN' ? 'blue' : 'slate'}>{u.role === 'ADMIN' ? 'Administrador' : 'Asesora'}</Badge>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={
                          u.isActive
                            ? 'inline-flex items-center gap-1.5 rounded-full bg-accent-50 px-2.5 py-1 text-xs font-semibold text-accent-700'
                            : 'inline-flex items-center gap-1.5 rounded-full bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700'
                        }
                      >
                        <span className={u.isActive ? 'h-1.5 w-1.5 rounded-full bg-accent-600' : 'h-1.5 w-1.5 rounded-full bg-red-500'} />
                        {u.isActive ? 'Activa' : 'Suspendida'}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap justify-end gap-2">
                        <Button variant="outline" size="sm" onClick={() => toggle(u)}>
                          {u.isActive ? 'Suspender' : 'Activar'}
                        </Button>
                        <Button variant="ghost" size="sm" onClick={() => openReset(u)}>
                          <LockIcon size={15} /> Restablecer
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Modal
        open={!!resetTarget}
        onClose={() => setResetTarget(null)}
        title="Restablecer contraseña"
        description={resetTarget ? `Asignar una contraseña temporal a ${resetTarget.fullName} (${resetTarget.username}).` : undefined}
        footer={
          <>
            <Button variant="outline" onClick={() => setResetTarget(null)}>Cancelar</Button>
            <Button onClick={confirmReset} loading={saving}>
              <LockIcon size={17} /> Asignar contraseña
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <Field label="Contraseña temporal" hint="Mínimo 6 caracteres. La asesora deberá cambiarla al ingresar.">
            <TextInput value={tempPass} onChange={(e) => setTempPass(e.target.value)} />
          </Field>
          <Alert tone="amber">
            Comunique esta contraseña por un canal seguro. Al iniciar sesión, el sistema exigirá cambiarla.
          </Alert>
        </div>
      </Modal>
    </div>
  );
}
