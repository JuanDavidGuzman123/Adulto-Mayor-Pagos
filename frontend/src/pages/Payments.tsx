import { useEffect, useMemo, useState } from 'react';
import { api } from '../api/client';
import { ReceiptIcon, SearchIcon } from '../components/Icons';
import { Badge, Card, EmptyState, Spinner, TextInput } from '../components/ui';

type PaymentRow = {
  id: string;
  paymentPeriod: string;
  paymentDate: string;
  claimantType: string;
  claimantDocument: string;
  createdAt: string;
  beneficiary: { document: string; fullName: string };
  registeredBy: { fullName: string; username: string };
};

export function PaymentsPage() {
  const [rows, setRows] = useState<PaymentRow[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [periodFilter, setPeriodFilter] = useState('');

  useEffect(() => {
    (async () => {
      try {
        setRows(await api<PaymentRow[]>('/api/payments'));
      } catch (e: any) {
        setError(e.message || 'No se pudieron cargar los pagos');
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const periods = useMemo(() => {
    return Array.from(new Set(rows.map((r) => r.paymentPeriod))).sort((a, b) => b.localeCompare(a));
  }, [rows]);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return rows.filter((r) => {
      const matchesPeriod = !periodFilter || r.paymentPeriod === periodFilter;
      if (!matchesPeriod) return false;
      if (!needle) return true;
      return (
        r.beneficiary.fullName.toLowerCase().includes(needle) ||
        r.beneficiary.document.toLowerCase().includes(needle) ||
        r.claimantDocument.toLowerCase().includes(needle) ||
        r.registeredBy.fullName.toLowerCase().includes(needle)
      );
    });
  }, [rows, q, periodFilter]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-brand-900">Pagos registrados</h1>
          <p className="mt-1 text-sm text-slate-600">Historial de pagos. Los registros no se eliminan desde esta pantalla.</p>
        </div>
        <Badge tone="blue" className="text-sm">{rows.length} registros</Badge>
      </div>

      <Card className="p-4">
        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <SearchIcon size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <TextInput
              className="pl-10"
              placeholder="Buscar por beneficiario, documento, reclamante o asesora"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
          <select className="input sm:w-52" value={periodFilter} onChange={(e) => setPeriodFilter(e.target.value)}>
            <option value="">Todos los periodos</option>
            {periods.map((p) => (
              <option key={p} value={p}>{p}</option>
            ))}
          </select>
        </div>
      </Card>

      <Card className="overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center gap-3 py-16 text-slate-500">
            <Spinner /> Cargando pagos...
          </div>
        ) : error ? (
          <EmptyState icon={<ReceiptIcon size={24} />} title="No se pudieron cargar los pagos" description={error} />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={<ReceiptIcon size={24} />}
            title={rows.length === 0 ? 'Aún no hay pagos registrados' : 'Sin resultados'}
            description={
              rows.length === 0
                ? 'Cuando registres un pago desde la consulta de beneficiario, aparecerá aquí.'
                : 'Prueba con otro documento, nombre o periodo.'
            }
          />
        ) : (
          <>
            {/* Tabla escritorio */}
            <div className="hidden overflow-x-auto md:block">
              <table className="min-w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                    <th className="px-4 py-3 font-semibold">Periodo</th>
                    <th className="px-4 py-3 font-semibold">Fecha pago</th>
                    <th className="px-4 py-3 font-semibold">Beneficiario</th>
                    <th className="px-4 py-3 font-semibold">Reclamante</th>
                    <th className="px-4 py-3 font-semibold">Registró</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filtered.map((r) => (
                    <tr key={r.id} className="transition hover:bg-slate-50/80">
                      <td className="whitespace-nowrap px-4 py-3">
                        <span className="rounded-lg bg-brand-50 px-2.5 py-1 text-xs font-bold text-brand-800">{r.paymentPeriod}</span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-slate-600">{new Date(r.paymentDate).toLocaleDateString('es-CO')}</td>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-slate-800">{r.beneficiary.fullName}</p>
                        <p className="text-xs text-slate-500">{r.beneficiary.document}</p>
                      </td>
                      <td className="px-4 py-3">
                        <Badge tone={r.claimantType === 'BENEFICIARIO' ? 'blue' : 'slate'}>
                          {r.claimantType === 'BENEFICIARIO' ? 'Beneficiario' : 'Apoderado'}
                        </Badge>
                        <p className="mt-1 text-xs text-slate-500">{r.claimantDocument}</p>
                      </td>
                      <td className="px-4 py-3 text-slate-600">{r.registeredBy.fullName}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Tarjetas móvil */}
            <ul className="divide-y divide-slate-100 md:hidden">
              {filtered.map((r) => (
                <li key={r.id} className="p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold text-slate-800">{r.beneficiary.fullName}</p>
                      <p className="text-xs text-slate-500">Doc. {r.beneficiary.document}</p>
                    </div>
                    <span className="rounded-lg bg-brand-50 px-2.5 py-1 text-xs font-bold text-brand-800">{r.paymentPeriod}</span>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-600">
                    <Badge tone={r.claimantType === 'BENEFICIARIO' ? 'blue' : 'slate'}>
                      {r.claimantType === 'BENEFICIARIO' ? 'Beneficiario' : 'Apoderado'}
                    </Badge>
                    <span>{new Date(r.paymentDate).toLocaleDateString('es-CO')}</span>
                    <span>·</span>
                    <span>{r.registeredBy.fullName}</span>
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
      </Card>
    </div>
  );
}
