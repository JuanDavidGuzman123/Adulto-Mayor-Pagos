import { useEffect, useMemo, useState } from 'react';
import { api, apiBlob } from '../api/client';
import { ChartIcon, DownloadIcon, ReceiptIcon, UsersIcon } from '../components/Icons';
import { Alert, Badge, Button, Card, EmptyState, Spinner, StatCard, TextInput } from '../components/ui';

type PeriodRow = { periodId: string; period: string; range: string; startedAt: string; endedAt: string | null; isActive: boolean; total: number };
type Summary = {
  totalPayments: number;
  byPeriod: PeriodRow[];
  byUser: Array<{ user: { fullName?: string; username?: string; id: string }; total: number }>;
  recent: any[];
  notes: { pendingPayments: string; consultations: string };
};
type OfficeSummary = { totalPayments: number; offices: Array<{ officeId: string; officeName: string; totalPayments: number }>; periods: Array<{ id: string; name: string; startedAt: string; endedAt: string | null; isActive: boolean }> };
type OpRow = {
  id: string;
  paymentDate: string;
  claimantType: string;
  claimantDocument: string;
  createdAt: string;
  beneficiary: { document: string; fullName: string };
  registeredBy: { id: string; fullName: string; username: string } | null;
  period: { id: string; name: string; startedAt: string; endedAt: string | null; isActive: boolean } | null;
};
type OperationsRes = { total: number; rows: OpRow[]; periods: any[]; offices: Array<{ id: string; fullName: string; username: string; role: string }> };

function fmtDate(v?: string | null) { if (!v) return '-'; const d = new Date(v); return isNaN(d.getTime()) ? '-' : d.toLocaleDateString('es-CO'); }
function fmtDateTime(v?: string | null) { if (!v) return '-'; const d = new Date(v); return isNaN(d.getTime()) ? '-' : d.toLocaleString('es-CO'); }

export function ReportsPage() {
  const [periodId, setPeriodId] = useState('');
  const [officeId, setOfficeId] = useState('');
  const [beneficiaryDocument, setBeneficiaryDocument] = useState('');

  const [summary, setSummary] = useState<Summary | null>(null);
  const [officeSummary, setOfficeSummary] = useState<OfficeSummary | null>(null);
  const [ops, setOps] = useState<OperationsRes | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState(false);

  const load = async (pid = periodId, oid = officeId, doc = beneficiaryDocument) => {
    setLoading(true);
    setError('');
    try {
      const qs = new URLSearchParams();
      if (pid) qs.set('periodId', pid);
      const qsOps = new URLSearchParams();
      if (pid) qsOps.set('periodId', pid);
      if (oid) qsOps.set('officeId', oid);
      if (doc.trim()) qsOps.set('beneficiaryDocument', doc.trim());
      const [s, o, op] = await Promise.all([
        api<Summary>(`/api/reports/summary${qs.toString() ? '?' + qs.toString() : ''}`),
        api<OfficeSummary>(`/api/reports/by-office${qs.toString() ? '?' + qs.toString() : ''}`),
        api<OperationsRes>(`/api/reports/operations${qsOps.toString() ? '?' + qsOps.toString() : ''}`),
      ]);
      setSummary(s);
      setOfficeSummary(o);
      setOps(op);
    } catch (e: any) {
      setError(e.message || 'No se pudieron cargar los reportes');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load('', '', ''); /* eslint-disable-next-line */ }, []);

  const periods = useMemo(() => officeSummary?.periods || summary?.byPeriod?.map(p => ({ id: p.periodId, name: p.period, startedAt: p.startedAt, endedAt: p.endedAt, isActive: p.isActive })) || [], [officeSummary, summary]);
  const offices = useMemo(() => ops?.offices || [], [ops]);

  const selectedPeriodLabel = useMemo(() => {
    if (!periodId) return 'Todos los periodos';
    const p = (summary?.byPeriod || []).find(x => x.periodId === periodId);
    return p ? (p.range + (p.isActive ? ' (activo)' : '')) : 'Periodo seleccionado';
  }, [periodId, summary]);

  const topOffice = useMemo(() => {
    const list = officeSummary?.offices || [];
    if (!list.length) return null;
    return list[0];
  }, [officeSummary]);

  const officesWithPayments = officeSummary?.offices?.length || 0;

  const exportExcel = async () => {
    setExporting(true);
    setError('');
    try {
      const qs = new URLSearchParams();
      if (periodId) qs.set('periodId', periodId);
      if (officeId) qs.set('officeId', officeId);
      if (beneficiaryDocument.trim()) qs.set('beneficiaryDocument', beneficiaryDocument.trim());
      const blob = await apiBlob(`/api/reports/export/payments${qs.toString() ? '?' + qs.toString() : ''}`);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'pagos_operaciones.xlsx';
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
          <p className="mt-1 text-sm text-slate-600">Consulte pagos por oficina y por periodo, y revise qu? oficina registr? cada operaci?n.</p>
        </div>
        <Button variant="success" onClick={exportExcel} loading={exporting}>
          {!exporting && <DownloadIcon size={18} />}
          Exportar a Excel
        </Button>
      </div>

      <Card className="p-4">
        <div className="grid gap-3 md:grid-cols-4">
          <div>
            <label className="label">Periodo</label>
            <select className="input" value={periodId} onChange={(e) => setPeriodId(e.target.value)}>
              <option value="">Todos los periodos</option>
              {(summary?.byPeriod || []).map((p) => (
                <option key={p.periodId} value={p.periodId}>{p.range} {p.isActive ? '(activo)' : ''}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Oficina</label>
            <select className="input" value={officeId} onChange={(e) => setOfficeId(e.target.value)}>
              <option value="">Todas las oficinas</option>
              {offices.map((o) => (
                <option key={o.id} value={o.id}>{o.fullName} ({o.username})</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Documento beneficiario</label>
            <TextInput placeholder="Ej. 12345678" value={beneficiaryDocument} onChange={(e) => setBeneficiaryDocument(e.target.value)} />
          </div>
          <div className="flex items-end">
            <Button onClick={() => load()} loading={loading} className="w-full">
              {!loading && <ChartIcon size={18} />} Aplicar filtros
            </Button>
          </div>
        </div>
        {error && <div className="mt-3"><Alert tone="red">{error}</Alert></div>}
      </Card>

      {loading && !summary ? (
        <div className="flex items-center justify-center gap-3 py-16 text-slate-500"><Spinner /> Cargando reportes...</div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Total de pagos registrados" value={summary?.totalPayments ?? 0} icon={<ReceiptIcon size={19} />} />
            <StatCard label="Oficinas que registraron pagos" value={officesWithPayments} icon={<UsersIcon size={19} />} />
            <StatCard label="Oficina con m?s pagos" value={topOffice ? topOffice.totalPayments : 0} icon={<ChartIcon size={19} />} />
            <Card className="p-5">
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Periodo seleccionado</p>
              <p className="mt-2 text-sm font-semibold text-brand-900">{selectedPeriodLabel}</p>
              {topOffice && <p className="mt-1 text-xs text-slate-500">Mayor: {topOffice.officeName}</p>}
            </Card>
          </div>

          <Card className="overflow-hidden">
            <div className="border-b border-slate-100 px-5 py-4">
              <h2 className="font-bold text-brand-900">Pagos por oficina</h2>
              <p className="text-xs text-slate-500">Cantidad de pagos registrados por cada oficina (seg?n filtro de periodo).</p>
            </div>
            {!officeSummary || officeSummary.offices.length === 0 ? (
              <EmptyState icon={<UsersIcon size={22} />} title="Sin pagos para el filtro" description="No hay pagos registrados para el periodo seleccionado." />
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full text-left text-sm">
                  <thead>
                    <tr className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                      <th className="px-5 py-2.5 font-semibold">Oficina</th>
                      <th className="px-5 py-2.5 font-semibold">Usuario</th>
                      <th className="px-5 py-2.5 font-semibold">Cantidad de pagos registrados</th>
                      <th className="px-5 py-2.5 font-semibold">Periodo consultado</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {officeSummary.offices.map((o) => {
                      const u = offices.find(x => x.id === o.officeId);
                      return (
                        <tr key={o.officeId} className="hover:bg-slate-50/70">
                          <td className="px-5 py-3 font-medium text-slate-800">{o.officeName}</td>
                          <td className="px-5 py-3 text-slate-600">{u?.username || '?'}</td>
                          <td className="px-5 py-3"><span className="rounded-lg bg-brand-50 px-2.5 py-1 text-xs font-bold text-brand-800">{o.totalPayments}</span></td>
                          <td className="px-5 py-3 text-slate-600">{selectedPeriodLabel}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          <Card className="overflow-hidden">
            <div className="border-b border-slate-100 px-5 py-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-bold text-brand-900">Operaciones registradas</h2>
                <p className="text-xs text-slate-500">Detalle de pagos y la oficina que realiz? cada registro.</p>
              </div>
              <Badge tone="blue">{ops?.total ?? 0} registros</Badge>
            </div>
            {!ops || ops.rows.length === 0 ? (
              <EmptyState icon={<ReceiptIcon size={22} />} title="Sin operaciones para los filtros" />
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full text-left text-sm">
                  <thead>
                    <tr className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                      <th className="px-4 py-2.5 font-semibold">Beneficiario</th>
                      <th className="px-4 py-2.5 font-semibold">Documento</th>
                      <th className="px-4 py-2.5 font-semibold">Oficina que registr?</th>
                      <th className="px-4 py-2.5 font-semibold">Fecha de registro</th>
                      <th className="px-4 py-2.5 font-semibold">Periodo</th>
                      <th className="px-4 py-2.5 font-semibold">Tipo reclamante</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {ops.rows.map((r) => (
                      <tr key={r.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3 font-medium text-slate-800">{r.beneficiary?.fullName || '?'}</td>
                        <td className="px-4 py-3 text-slate-600">{r.beneficiary?.document || '?'}</td>
                        <td className="px-4 py-3 text-slate-700">
                          {r.registeredBy?.fullName || 'Sin oficina identificada'}
                          {r.registeredBy?.username && <span className="block text-xs text-slate-500">{r.registeredBy.username}</span>}
                        </td>
                        <td className="px-4 py-3 text-slate-600">{fmtDateTime(r.createdAt)}</td>
                        <td className="px-4 py-3 text-slate-600">{r.period?.name || '?'}</td>
                        <td className="px-4 py-3">
                          <Badge tone={r.claimantType === 'BENEFICIARIO' ? 'blue' : 'slate'}>
                            {r.claimantType === 'BENEFICIARIO' ? 'Beneficiario' : 'Apoderado'}
                          </Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          <Card className="p-5">
            <h2 className="font-bold text-brand-900">Notas</h2>
            <ul className="mt-2 space-y-1.5 text-sm text-slate-600">
              <li>? El periodo se detecta autom?ticamente al importar un Excel; al importar uno nuevo, el periodo anterior se cierra y sus pagos se conservan.</li>
              <li>? Los pagos quedan asociados a la cuenta que inici? sesi?n (no se puede atribuir a otra oficina desde el frontend).</li>
              <li>? {summary?.notes?.pendingPayments || ''}</li>
            </ul>
          </Card>
        </>
      )}
    </div>
  );
}
