import { useEffect, useState } from 'react';
import { api, apiBlob } from '../api/client';
import { ChartIcon, DownloadIcon, ReceiptIcon, UsersIcon } from '../components/Icons';
import { Alert, Badge, Button, Card, EmptyState, Spinner, StatCard } from '../components/ui';

type Summary = {
  totalPayments: number;
  byPeriod: Array<{ periodId: string; period: string; range: string; startedAt: string; endedAt: string | null; isActive: boolean; total: number }>;
  byUser: Array<{ user: { fullName?: string; username?: string; id: string }; total: number }>;
  notes: { pendingPayments: string; consultations: string };
};

export function ReportsPage() {
  const [periodId, setPeriodId] = useState('');
  const [data, setData] = useState<Summary | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState(false);

  const load = async (pid = periodId) => {
    setLoading(true);
    setError('');
    try {
      const q = pid ? `?periodId=${encodeURIComponent(pid)}` : '';
      setData(await api<Summary>(`/api/reports/summary${q}`));
    } catch (e: any) {
      setError(e.message || 'No se pudieron cargar los reportes');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const exportExcel = async () => {
    setExporting(true);
    setError('');
    try {
      const q = periodId ? `?periodId=${encodeURIComponent(periodId)}` : '';
      const blob = await apiBlob(`/api/reports/export/payments${q}`);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'pagos.xlsx';
      a.click();
      URL.revokeObjectURL(url);
    } catch (e: any) {
      setError(e.message || 'No se pudo exportar');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-brand-900">Reportes</h1>
          <p className="mt-1 text-sm text-slate-600">Resumen de pagos por periodo. Un periodo nuevo inicia automáticamente al importar un Excel.</p>
        </div>
        <Button variant="success" onClick={exportExcel} loading={exporting}>
          {!exporting && <DownloadIcon size={18} />}
          Exportar a Excel
        </Button>
      </div>

      <Card className="p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex-1">
            <label className="label">Filtrar por periodo</label>
            <select className="input" value={periodId} onChange={(e) => setPeriodId(e.target.value)}>
              <option value="">Todos los periodos</option>
              {(data?.byPeriod || []).map((p) => (
                <option key={p.periodId} value={p.periodId}>
                  {p.range} {p.isActive ? '(activo)' : ''}
                </option>
              ))}
            </select>
          </div>
          <Button onClick={() => load()} loading={loading} className="sm:w-auto">
            {!loading && <ChartIcon size={18} />}
            Aplicar filtro
          </Button>
        </div>
        {error && <div className="mt-3"><Alert tone="red">{error}</Alert></div>}
      </Card>

      {loading && !data ? (
        <div className="flex items-center justify-center gap-3 py-16 text-slate-500">
          <Spinner /> Cargando reportes...
        </div>
      ) : data ? (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <StatCard label="Total de pagos registrados" value={data.totalPayments} icon={<ReceiptIcon size={19} />} />
            <StatCard label="Periodos" value={data.byPeriod.length} icon={<ChartIcon size={19} />} />
            <StatCard label="Asesoras con registros" value={data.byUser.length} icon={<UsersIcon size={19} />} />
          </div>

          <div className="grid gap-5 lg:grid-cols-2">
            <Card className="overflow-hidden">
              <div className="border-b border-slate-100 px-5 py-4">
                <h2 className="font-bold text-brand-900">Pagos por periodo</h2>
                <p className="text-xs text-slate-500">Rango de tiempo detectado por importación de Excel.</p>
              </div>
              {data.byPeriod.length === 0 ? (
                <EmptyState icon={<ChartIcon size={22} />} title="Sin periodos registrados" description="Importa un Excel para iniciar el primer periodo." />
              ) : (
                <div className="overflow-x-auto">
                  <table className="min-w-full text-left text-sm">
                    <thead>
                      <tr className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                        <th className="px-5 py-2.5 font-semibold">Periodo</th>
                        <th className="px-5 py-2.5 text-right font-semibold">Pagos</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {data.byPeriod.map((r) => (
                        <tr key={r.periodId} className="hover:bg-slate-50/70">
                          <td className="px-5 py-3">
                            <p className="font-medium text-slate-800">{r.range}</p>
                            <p className="text-xs text-slate-500">
                              {r.isActive ? <span className="text-accent-700 font-medium">Activo</span> : 'Cerrado'}
                              {' · '}{new Date(r.startedAt).toLocaleDateString('es-CO')} {r.endedAt ? `- ${new Date(r.endedAt).toLocaleDateString('es-CO')}` : '- actual'}
                            </p>
                          </td>
                          <td className="px-5 py-3 text-right">
                            <span className="rounded-lg bg-brand-50 px-2.5 py-1 text-xs font-bold text-brand-800">{r.total}</span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>

            <Card className="overflow-hidden">
              <div className="border-b border-slate-100 px-5 py-4">
                <h2 className="font-bold text-brand-900">Pagos por asesora</h2>
                <p className="text-xs text-slate-500">Cantidad de pagos registrados por cuenta.</p>
              </div>
              {data.byUser.length === 0 ? (
                <EmptyState icon={<UsersIcon size={22} />} title="Sin datos para el filtro" />
              ) : (
                <div className="overflow-x-auto">
                  <table className="min-w-full text-left text-sm">
                    <thead>
                      <tr className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                        <th className="px-5 py-2.5 font-semibold">Asesora</th>
                        <th className="px-5 py-2.5 text-right font-semibold">Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {data.byUser.map((r) => (
                        <tr key={r.user.id} className="hover:bg-slate-50/70">
                          <td className="px-5 py-3">
                            <p className="font-medium text-slate-800">{r.user.fullName || r.user.username || r.user.id}</p>
                            {r.user.username && <p className="text-xs text-slate-500">{r.user.username}</p>}
                          </td>
                          <td className="px-5 py-3 text-right">
                            <span className="rounded-lg bg-accent-50 px-2.5 py-1 text-xs font-bold text-accent-700">{r.total}</span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>
          </div>

          <Card className="p-5">
            <h2 className="font-bold text-brand-900">Notas</h2>
            <ul className="mt-2 space-y-1.5 text-sm text-slate-600">
              <li>• Pagos pendientes: {data.notes.pendingPayments}</li>
              <li>• Beneficiarios consultados: {data.notes.consultations}</li>
              <li>• El periodo se detecta automáticamente al importar un Excel; al importar uno nuevo, el periodo anterior se cierra y sus pagos se conservan para el reporte.</li>
            </ul>
          </Card>
        </>
      ) : null}
    </div>
  );
}
