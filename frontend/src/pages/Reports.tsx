import { useEffect, useState } from 'react';
import { api, apiBlob } from '../api/client';
import { ChartIcon, DownloadIcon, ReceiptIcon, SearchIcon, UsersIcon } from '../components/Icons';
import { Alert, Badge, Button, Card, EmptyState, Spinner, StatCard, TextInput } from '../components/ui';

type Summary = {
  totalPayments: number;
  byPeriod: Array<{ period: string; total: number }>;
  byUser: Array<{ user: { fullName?: string; username?: string; id: string }; total: number }>;
  notes: { pendingPayments: string; consultations: string };
};

export function ReportsPage() {
  const [period, setPeriod] = useState('');
  const [data, setData] = useState<Summary | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState(false);

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const q = period.trim() ? `?period=${encodeURIComponent(period.trim())}` : '';
      setData(await api<Summary>(`/api/reports/summary${q}`));
    } catch (e: any) {
      setError(e.message || 'No se pudieron cargar los reportes');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const exportExcel = async () => {
    setExporting(true);
    setError('');
    try {
      const q = period.trim() ? `?period=${encodeURIComponent(period.trim())}` : '';
      const blob = await apiBlob(`/api/reports/export/payments${q}`);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = period.trim() ? `pagos_${period.trim()}.xlsx` : 'pagos.xlsx';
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
          <p className="mt-1 text-sm text-slate-600">Resumen de pagos registrados, filtrable por periodo.</p>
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
            <div className="relative">
              <SearchIcon size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <TextInput
                className="pl-10"
                placeholder="Ej: 2026-05 (vacío = todos)"
                value={period}
                onChange={(e) => setPeriod(e.target.value)}
              />
            </div>
          </div>
          <Button onClick={load} loading={loading} className="sm:w-auto">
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
            <StatCard label="Periodos con pagos" value={data.byPeriod.length} icon={<ChartIcon size={19} />} />
            <StatCard label="Asesoras con registros" value={data.byUser.length} icon={<UsersIcon size={19} />} />
          </div>

          <div className="grid gap-5 lg:grid-cols-2">
            <Card className="overflow-hidden">
              <div className="border-b border-slate-100 px-5 py-4">
                <h2 className="font-bold text-brand-900">Pagos por periodo</h2>
                <p className="text-xs text-slate-500">Distribución según el periodo registrado.</p>
              </div>
              {data.byPeriod.length === 0 ? (
                <EmptyState icon={<ChartIcon size={22} />} title="Sin datos para el filtro" />
              ) : (
                <div className="overflow-x-auto">
                  <table className="min-w-full text-left text-sm">
                    <thead>
                      <tr className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                        <th className="px-5 py-2.5 font-semibold">Periodo</th>
                        <th className="px-5 py-2.5 text-right font-semibold">Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {data.byPeriod.map((r) => (
                        <tr key={r.period} className="hover:bg-slate-50/70">
                          <td className="px-5 py-3 font-medium text-slate-800">{r.period}</td>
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
            </ul>
          </Card>
        </>
      ) : null}
    </div>
  );
}
