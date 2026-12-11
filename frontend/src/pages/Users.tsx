import { FormEvent, useEffect, useMemo, useState } from 'react';
import { api, apiBlob } from '../api/client';
import { Alert, Badge, Button, Card, EmptyState, Field, Modal, Spinner, TextInput } from '../components/ui';
import { DownloadIcon, LockIcon, SearchIcon, UploadIcon, UsersIcon } from '../components/Icons';

type UserRow = {
  id: string;
  fullName: string;
  document: string | null;
  username: string;
  role: string;
  isActive: boolean;
  mustChangePassword: boolean;
  createdAt: string;
};

type BulkRow = { rowNumber: number; fullName: string; username: string; status: 'VALIDA' | 'ERROR'; errors: string[] };
type BulkPreview = { total: number; validCount: number; errorCount: number; rows: BulkRow[] };
type BulkResult = { total: number; createdCount: number; failedCount: number; created: Array<{ rowNumber:number; fullName:string; username:string; temporaryPassword:string }>; failed: Array<{ rowNumber:number; fullName:string; username:string; errors:string[] }> };

export function UsersPage() {
  const [rows, setRows] = useState<UserRow[]>([]);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');

  // create office
  const [newName, setNewName] = useState('');
  const [newUser, setNewUser] = useState('');
  const [creating, setCreating] = useState(false);
  const [createdCreds, setCreatedCreds] = useState<{ fullName: string; username: string; temporaryPassword: string } | null>(null);

  // reset
  const [resetResult, setResetResult] = useState<{ fullName: string; username: string; temporaryPassword: string } | null>(null);
  const [saving, setSaving] = useState(false);

  // bulk
  const [bulkFile, setBulkFile] = useState<File | null>(null);
  const [bulkPreview, setBulkPreview] = useState<BulkPreview | null>(null);
  const [bulkResult, setBulkResult] = useState<BulkResult | null>(null);
  const [bulkLoading, setBulkLoading] = useState(false);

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

  useEffect(() => { load(); }, []);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (!needle) return rows;
    return rows.filter((u) => (u.fullName || '').toLowerCase().includes(needle) || (u.username || '').toLowerCase().includes(needle));
  }, [rows, q]);

  const toggle = async (u: UserRow) => {
    setMsg(''); setError('');
    try {
      await api(`/api/users/${u.id}/status`, { method: 'PATCH', body: JSON.stringify({ isActive: !u.isActive }) });
      setMsg(`Cuenta ${!u.isActive ? 'activada' : 'suspendida'}: ${u.username}`);
      await load();
    } catch (e: any) { setError(e.message); }
  };

  const resetPassword = async (u: UserRow) => {
    if (!confirm(`?Restablecer la contrase?a de ${u.fullName} (${u.username})? Se generar? una contrase?a temporal nueva.`)) return;
    setSaving(true); setMsg(''); setError('');
    try {
      const res = await api<{ fullName: string; username: string; temporaryPassword: string }>(`/api/users/${u.id}/reset-password`, { method: 'PATCH' });
      setResetResult(res);
      setMsg(`Contrase?a temporal generada para ${res.username}. Debe cambiarla al ingresar.`);
      await load();
    } catch (e: any) { setError(e.message); }
    finally { setSaving(false); }
  };

  const createOffice = async (e: FormEvent) => {
    e.preventDefault();
    setCreating(true); setError(''); setMsg(''); setCreatedCreds(null);
    try {
      const res = await api<{ user: UserRow; temporaryPassword: string }>('/api/users/offices', {
        method: 'POST',
        body: JSON.stringify({ fullName: newName.trim(), username: newUser.trim() }),
      });
      setCreatedCreds({ fullName: res.user.fullName, username: res.user.username, temporaryPassword: res.temporaryPassword });
      setNewName(''); setNewUser('');
      setMsg('Oficina creada correctamente.');
      await load();
    } catch (e: any) { setError(e.message || 'No se pudo crear la oficina'); }
    finally { setCreating(false); }
  };

  const downloadTemplate = async () => {
    try {
      const blob = await apiBlob('/api/users/offices/template');
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = 'plantilla_oficinas.xlsx'; a.click();
      URL.revokeObjectURL(url);
    } catch (e: any) { setError(e.message || 'No se pudo descargar la plantilla'); }
  };

  const uploadPreview = async () => {
    if (!bulkFile) { setError('Seleccione un archivo Excel.'); return; }
    setBulkLoading(true); setError(''); setBulkResult(null);
    try {
      const fd = new FormData();
      fd.append('file', bulkFile);
      const res = await api<BulkPreview>('/api/users/offices/bulk-preview', { method: 'POST', body: fd });
      setBulkPreview(res);
    } catch (e: any) { setError(e.message || 'No se pudo analizar el archivo'); }
    finally { setBulkLoading(false); }
  };

  const confirmBulk = async () => {
    if (!bulkFile) return;
    if (!confirm('Se crear?n las cuentas v?lidas. ?Continuar?')) return;
    setBulkLoading(true); setError('');
    try {
      const fd = new FormData();
      fd.append('file', bulkFile);
      const res = await api<BulkResult>('/api/users/offices/bulk-confirm', { method: 'POST', body: fd });
      setBulkResult(res);
      setBulkPreview(null);
      setBulkFile(null);
      await load();
    } catch (e: any) { setError(e.message || 'No se pudo completar la carga masiva'); }
    finally { setBulkLoading(false); }
  };

  const downloadCreds = (items: Array<{ fullName: string; username: string; temporaryPassword: string }>, filename: string) => {
    const header = 'Nombre de la oficina,Usuario,Contrase?a temporal\n';
    const body = items.map(i => [i.fullName, i.username, i.temporaryPassword].map(v => '"' + String(v).replace(/"/g, '""') + '"').join(',')).join('\n');
    const blob = new Blob([header + body], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = filename; a.click(); URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-brand-900">Gesti?n de oficinas</h1>
        <p className="mt-1 text-sm text-slate-600">Cada oficina tiene una cuenta compartida. Cree cuentas, c?rguelas masivamente y gestione su acceso.</p>
      </div>

      {msg && <Alert tone="green">{msg}</Alert>}
      {error && <Alert tone="red">{error}</Alert>}

      {createdCreds && (
        <Card className="p-4 border-accent-200 bg-accent-50">
          <h3 className="font-semibold text-brand-900">Credenciales generadas (mostrar una sola vez)</h3>
          <p className="mt-1 text-sm text-slate-700">Oficina: <b>{createdCreds.fullName}</b> ? Usuario: <b>{createdCreds.username}</b> ? Contrase?a temporal: <b className="font-mono">{createdCreds.temporaryPassword}</b></p>
          <div className="mt-3 flex gap-2">
            <Button variant="outline" size="sm" onClick={() => downloadCreds([createdCreds], 'credencial_oficina.csv')}>Descargar CSV</Button>
            <Button variant="ghost" size="sm" onClick={() => setCreatedCreds(null)}>Ocultar</Button>
          </div>
        </Card>
      )}

      {resetResult && (
        <Card className="p-4 border-amber-200 bg-amber-50">
          <h3 className="font-semibold text-brand-900">Contrase?a restablecida (mostrar una sola vez)</h3>
          <p className="mt-1 text-sm text-slate-700">Oficina: <b>{resetResult.fullName}</b> ? Usuario: <b>{resetResult.username}</b> ? Contrase?a temporal: <b className="font-mono">{resetResult.temporaryPassword}</b></p>
          <div className="mt-3 flex gap-2">
            <Button variant="outline" size="sm" onClick={() => downloadCreds([resetResult], 'credencial_restablecida.csv')}>Descargar CSV</Button>
            <Button variant="ghost" size="sm" onClick={() => setResetResult(null)}>Ocultar</Button>
          </div>
        </Card>
      )}

      <div className="grid gap-5 lg:grid-cols-2">
        <Card className="p-5">
          <h2 className="text-lg font-semibold text-brand-900">Crear oficina</h2>
          <p className="mt-1 text-sm text-slate-600">La contrase?a temporal se genera autom?ticamente.</p>
          <form onSubmit={createOffice} className="mt-4 space-y-3">
            <Field label="Nombre de la oficina">
              <TextInput value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Ej. Oficina Centro" required />
            </Field>
            <Field label="Nombre de usuario">
              <TextInput value={newUser} onChange={(e) => setNewUser(e.target.value)} placeholder="Ej. oficina.centro" required />
            </Field>
            <Button type="submit" loading={creating} disabled={creating}>{creating ? 'Creando...' : 'Crear oficina'}</Button>
          </form>
        </Card>

        <Card className="p-5">
          <h2 className="text-lg font-semibold text-brand-900">Carga masiva (Excel)</h2>
          <p className="mt-1 text-sm text-slate-600">Descargue la plantilla, compl?tela y c?rguela. Se generan contrase?as temporales para cada cuenta v?lida.</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button variant="outline" onClick={downloadTemplate}><DownloadIcon size={16} /> Descargar plantilla</Button>
          </div>
          <div className="mt-4 space-y-3">
            <input type="file" accept=".xlsx,.xls" onChange={(e) => { setBulkFile(e.target.files?.[0] || null); setBulkPreview(null); setBulkResult(null); }} className="block w-full text-sm text-slate-600" />
            <div className="flex gap-2">
              <Button variant="outline" onClick={uploadPreview} disabled={!bulkFile || bulkLoading}><UploadIcon size={16} /> Analizar archivo</Button>
              <Button onClick={confirmBulk} disabled={!bulkPreview || bulkPreview.validCount === 0 || bulkLoading} loading={bulkLoading}>Crear cuentas v?lidas</Button>
            </div>
          </div>
          {bulkPreview && (
            <div className="mt-4 text-sm text-slate-700">
              <p><b>{bulkPreview.total}</b> filas ? <span className="text-green-700">{bulkPreview.validCount} v?lidas</span> ? <span className="text-red-700">{bulkPreview.errorCount} con errores</span></p>
              {bulkPreview.errorCount > 0 && (
                <div className="mt-2 max-h-40 overflow-auto rounded border border-red-100 bg-red-50 p-2 text-xs text-red-800">
                  {bulkPreview.rows.filter(r => r.status === 'ERROR').slice(0, 20).map(r => (
                    <div key={r.rowNumber}>Fila {r.rowNumber} ({r.username || r.fullName || 'sin datos'}): {r.errors.join('; ')}</div>
                  ))}
                  {bulkPreview.errorCount > 20 && <div>? y {bulkPreview.errorCount - 20} m?s.</div>}
                </div>
              )}
            </div>
          )}
          {bulkResult && (
            <div className="mt-4 rounded border border-slate-200 bg-slate-50 p-3 text-sm">
              <p className="font-medium text-slate-800">Resultado: {bulkResult.createdCount} creadas, {bulkResult.failedCount} con error.</p>
              {bulkResult.created.length > 0 && (
                <Button variant="outline" size="sm" className="mt-2" onClick={() => downloadCreds(bulkResult.created, 'credenciales_oficinas.csv')}>
                  <DownloadIcon size={16} /> Descargar credenciales generadas (CSV)
                </Button>
              )}
            </div>
          )}
        </Card>
      </div>

      <Card className="p-4">
        <div className="relative">
          <SearchIcon size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <TextInput className="pl-10" placeholder="Buscar por nombre de oficina o usuario" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
      </Card>

      <Card className="overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center gap-3 py-16 text-slate-500"><Spinner /> Cargando oficinas...</div>
        ) : filtered.length === 0 ? (
          <EmptyState icon={<UsersIcon size={24} />} title="Sin oficinas" description="No se encontraron cuentas con ese criterio." />
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                  <th className="px-4 py-3 font-semibold">Nombre de la oficina</th>
                  <th className="px-4 py-3 font-semibold">Usuario</th>
                  <th className="px-4 py-3 font-semibold">Rol</th>
                  <th className="px-4 py-3 font-semibold">Estado</th>
                  <th className="px-4 py-3 font-semibold">Creaci?n</th>
                  <th className="px-4 py-3 text-right font-semibold">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((u) => (
                  <tr key={u.id} className="transition hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <div>
                        <p className="font-semibold text-slate-800">{u.fullName}</p>
                        {u.mustChangePassword && <p className="text-xs font-medium text-amber-700">Clave temporal pendiente</p>}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-slate-600">{u.username}</td>
                    <td className="px-4 py-3">
                      <Badge tone={u.role === 'ADMIN' ? 'blue' : 'slate'}>{u.role === 'ADMIN' ? 'Administrador' : 'Oficina'}</Badge>
                    </td>
                    <td className="px-4 py-3">
                      <span className={u.isActive ? 'inline-flex items-center gap-1.5 rounded-full bg-accent-50 px-2.5 py-1 text-xs font-semibold text-accent-700' : 'inline-flex items-center gap-1.5 rounded-full bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700'}>
                        <span className={u.isActive ? 'h-1.5 w-1.5 rounded-full bg-accent-600' : 'h-1.5 w-1.5 rounded-full bg-red-500'} />
                        {u.isActive ? 'Activa' : 'Inactiva'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-600">{new Date(u.createdAt).toLocaleDateString('es-CO')}</td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap justify-end gap-2">
                        <Button variant="outline" size="sm" onClick={() => toggle(u)}>{u.isActive ? 'Desactivar' : 'Activar'}</Button>
                        <Button variant="ghost" size="sm" onClick={() => resetPassword(u)} disabled={saving}><LockIcon size={15} /> Restablecer</Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <p className="text-xs text-slate-500">Nota: las cuentas de oficina usan el rol interno ?Asesora? por compatibilidad; el cambio de nombre del rol queda pendiente. No se pueden eliminar oficinas con pagos registrados (solo desactivar).</p>
    </div>
  );
}
