import { FormEvent, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../api/client';
import {
  CheckCircleIcon,
  IdIcon,
  ReceiptIcon,
  SearchIcon,
  ShieldIcon,
  UserIcon,
  XCircleIcon,
  AlertIcon,
} from '../components/Icons';
import { Alert, Badge, Button, Card, Field, Modal, Spinner, TextInput, cn, type Tone } from '../components/ui';
import type { BeneficiaryResult } from '../types';

type ClaimantType = 'BENEFICIARIO' | 'APODERADO';

export function ConsultBeneficiaryPage() {
  const [params] = useSearchParams();
  const [documento, setDocumento] = useState(params.get('documento') || '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [data, setData] = useState<BeneficiaryResult | null>(null);

  const [claimantType, setClaimantType] = useState<ClaimantType>('BENEFICIARIO');
  const [claimantDoc, setClaimantDoc] = useState('');
  const [period, setPeriod] = useState('');
  const [paymentDate, setPaymentDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [payMsg, setPayMsg] = useState('');
  const [payErr, setPayErr] = useState('');
  const [paying, setPaying] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const search = async (docValue?: string) => {
    const doc = (docValue ?? documento).trim();
    if (!doc) return;
    setLoading(true);
    setError('');
    setPayMsg('');
    setPayErr('');
    setData(null);
    try {
      const res = await api<BeneficiaryResult>(`/api/beneficiaries/by-document/${encodeURIComponent(doc)}`);
      setData(res);
      if (res.result === 'ENCONTRADO') {
        setClaimantType('BENEFICIARIO');
        setClaimantDoc(res.beneficiary?.document || doc);
      }
    } catch (err: any) {
      setError(err.message || 'No se pudo consultar el beneficiario');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const q = params.get('documento');
    if (q) {
      setDocumento(q);
      search(q);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const validation = useMemo(() => {
    if (!data || data.result !== 'ENCONTRADO' || !data.beneficiary) return null;
    const b = data.beneficiary;
    const doc = claimantDoc.trim();

    if (data.eligibility === 'NO_HABILITADO') {
      return {
        ok: false,
        label: 'No habilitado',
        detail: 'El beneficiario no está habilitado según la información importada.',
        tone: 'red' as const,
      };
    }

    if (!doc) {
      return { ok: false, label: 'Falta documento', detail: 'Ingrese el documento de quien reclama.', tone: 'amber' as const };
    }

    if (claimantType === 'BENEFICIARIO') {
      if (doc !== b.document) {
        return {
          ok: false,
          label: 'No habilitado',
          detail: 'El documento ingresado no coincide con el documento del beneficiario.',
          tone: 'red' as const,
        };
      }
      if (data.eligibility === 'REQUIERE_REVISION') {
        return {
          ok: false,
          label: 'Requiere revisión',
          detail: 'El documento coincide, pero el estado del beneficiario no está definido en la base. Verifique la información antes de registrar.',
          tone: 'amber' as const,
        };
      }
      return {
        ok: true,
        label: 'Habilitado para reclamar',
        detail: 'El documento coincide con el beneficiario y está habilitado.',
        tone: 'green' as const,
      };
    }

    const proxy = b.proxies.find((p) => p.document === doc);
    if (!proxy) {
      return {
        ok: false,
        label: 'No habilitado',
        detail: 'El documento no corresponde a un apoderado asociado a este beneficiario.',
        tone: 'red' as const,
      };
    }
    if (proxy.isAuthorized === false) {
      return {
        ok: false,
        label: 'No habilitado',
        detail: 'El apoderado está asociado, pero no tiene autorización vigente.',
        tone: 'red' as const,
      };
    }
    if (data.eligibility === 'REQUIERE_REVISION') {
      return {
        ok: false,
        label: 'Requiere revisión',
        detail: 'El apoderado coincide, pero el estado del beneficiario requiere revisión.',
        tone: 'amber' as const,
      };
    }
    if (proxy.isAuthorized === null) {
      return {
        ok: true,
        label: 'Habilitado para reclamar',
        detail: 'El apoderado está asociado y el documento coincide. No hay dato de vigencia en la base: verifique físicamente la autorización.',
        tone: 'green' as const,
      };
    }
    return {
      ok: true,
      label: 'Habilitado para reclamar',
      detail: 'El apoderado está asociado y tiene autorización vigente.',
      tone: 'green' as const,
    };
  }, [data, claimantType, claimantDoc]);

  const onSubmitSearch = (e: FormEvent) => {
    e.preventDefault();
    search();
  };

  const openConfirm = () => {
    if (!data?.beneficiary || !validation?.ok) return;
    if (!period.trim()) {
      setPayErr('Ingrese el periodo o ciclo de pago.');
      return;
    }
    setPayErr('');
    setConfirmOpen(true);
  };

  const registerPayment = async () => {
    if (!data?.beneficiary || !validation?.ok) return;
    setPaying(true);
    setPayErr('');
    setPayMsg('');
    setConfirmOpen(false);
    try {
      await api('/api/payments', {
        method: 'POST',
        body: JSON.stringify({
          beneficiaryDocument: data.beneficiary.document,
          paymentPeriod: period.trim(),
          paymentDate,
          claimantType,
          claimantDocument: claimantDoc.trim(),
        }),
      });
      await search(data.beneficiary.document);
      setPayMsg('Pago registrado correctamente.');
      setPeriod('');
    } catch (err: any) {
      setPayErr(err.message || 'No se pudo registrar el pago');
    } finally {
      setPaying(false);
    }
  };

  const resultBadgeTone: Record<string, Tone> = {
    HABILITADO: 'green',
    NO_HABILITADO: 'red',
    REQUIERE_REVISION: 'amber',
  };

  const eligibilityLabel: Record<string, string> = {
    HABILITADO: 'Habilitado',
    NO_HABILITADO: 'No habilitado',
    REQUIERE_REVISION: 'Requiere revisión',
  };

  return (
    <div className="space-y-5">
      {/* Buscador */}
      <Card className="p-5 sm:p-6">
        <div className="flex items-center gap-2 text-brand-700">
          <SearchIcon size={18} />
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">Consulta</span>
        </div>
        <h1 className="mt-1.5 text-2xl font-bold text-brand-900">Consultar beneficiario</h1>
        <p className="mt-1 text-sm text-slate-600">Busque por documento, valide quién reclama y registre el pago si corresponde.</p>

        <form onSubmit={onSubmitSearch} className="mt-4 flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <IdIcon size={20} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              className="input input-lg pl-12"
              placeholder="Número de documento del beneficiario"
              value={documento}
              onChange={(e) => setDocumento(e.target.value)}
              inputMode="numeric"
              autoFocus
            />
          </div>
          <Button type="submit" size="lg" loading={loading} className="sm:w-auto">
            {!loading && <SearchIcon size={19} />}
            {loading ? 'Consultando...' : 'Buscar'}
          </Button>
        </form>
        {error && <div className="mt-3"><Alert tone="red">{error}</Alert></div>}
      </Card>

      {/* No encontrado */}
      {data && data.result === 'NO_ENCONTRADO' && (
        <Card className="animate-fade-in p-8 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-red-50 text-red-600">
            <XCircleIcon size={28} />
          </div>
          <h2 className="mt-4 text-lg font-bold text-brand-900">Beneficiario no encontrado</h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-slate-600">
            No se encontró un beneficiario con el documento <span className="font-semibold text-slate-800">{data.document}</span>.
            Verifique el número o consulte con el administrador.
          </p>
        </Card>
      )}

      {/* Encontrado */}
      {data?.result === 'ENCONTRADO' && data.beneficiary && (
        <div className="grid animate-fade-in gap-5 lg:grid-cols-5">
          {/* Datos del beneficiario */}
          <div className="space-y-5 lg:col-span-3">
            <Card className="overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-slate-50/70 px-5 py-4">
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-brand-900 text-base font-bold text-white">
                    {data.beneficiary.fullName.split(' ').slice(0, 2).map((w) => w[0]).join('')}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-lg font-bold leading-tight text-brand-900">{data.beneficiary.fullName}</p>
                    <p className="mt-0.5 text-sm text-slate-600">Documento: <span className="font-semibold text-slate-800">{data.beneficiary.document}</span></p>
                  </div>
                </div>
                <Badge tone={resultBadgeTone[data.eligibility || 'REQUIERE_REVISION'] || 'slate'}>
                  {data.eligibility === 'HABILITADO' && <CheckCircleIcon size={14} />}
                  {data.eligibility === 'NO_HABILITADO' && <XCircleIcon size={14} />}
                  {data.eligibility === 'REQUIERE_REVISION' && <AlertIcon size={14} />}
                  {eligibilityLabel[data.eligibility || ''] || 'Sin estado'}
                </Badge>
              </div>

              <div className="grid gap-3 p-5 sm:grid-cols-2">
                <div className="rounded-xl bg-slate-50 p-4">
                  <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Estado importado</p>
                  <p className="mt-1 font-semibold text-slate-800">{data.beneficiary.status || 'Sin información'}</p>
                </div>
                <div className="rounded-xl bg-slate-50 p-4">
                  <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Pagos registrados</p>
                  <p className="mt-1 font-semibold text-slate-800">{data.beneficiary.recentPayments.length}</p>
                </div>
              </div>

              <div className="border-t border-slate-100 p-5">
                <div className="flex items-center gap-2">
                  <UserIcon size={18} className="text-slate-400" />
                  <h3 className="font-semibold text-brand-900">Apoderado</h3>
                </div>
                {data.beneficiary.proxies.length === 0 ? (
                  <p className="mt-2 text-sm text-slate-500">No hay apoderado registrado para este beneficiario.</p>
                ) : (
                  <div className="mt-3 space-y-2">
                    {data.beneficiary.proxies.map((p) => (
                      <div key={p.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 px-4 py-3 text-sm">
                        <div>
                          <p className="font-semibold text-slate-800">{p.fullName}</p>
                          <p className="text-slate-600">Documento: {p.document}</p>
                        </div>
                        <Badge tone={p.isAuthorized === true ? 'green' : p.isAuthorized === false ? 'red' : 'amber'}>
                          {p.isAuthorized === true ? 'Autorización vigente' : p.isAuthorized === false ? 'Sin autorización' : 'Vigencia sin dato'}
                        </Badge>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {data.beneficiary.recentPayments.length > 0 && (
                <div className="border-t border-slate-100 p-5">
                  <div className="flex items-center gap-2">
                    <ReceiptIcon size={18} className="text-slate-400" />
                    <h3 className="font-semibold text-brand-900">Últimos pagos</h3>
                  </div>
                  <ul className="mt-3 divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200">
                    {data.beneficiary.recentPayments.map((p) => (
                      <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-sm">
                        <span className="font-medium text-slate-800">Periodo {p.paymentPeriod}</span>
                        <span className="text-slate-600">{new Date(p.paymentDate).toLocaleDateString('es-CO')}</span>
                        <Badge tone={p.claimantType === 'BENEFICIARIO' ? 'blue' : 'slate'}>{p.claimantType === 'BENEFICIARIO' ? 'Beneficiario' : 'Apoderado'}</Badge>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </Card>

            <Alert tone="amber" title="Verificación de identidad">
              La comparación de números no sustituye la verificación visual del documento físico de la persona presente.
            </Alert>
          </div>

          {/* Validación y registro */}
          <div className="space-y-5 lg:col-span-2">
            <Card className="p-5">
              <div className="flex items-center gap-2">
                <ShieldIcon size={19} className="text-brand-700" />
                <h2 className="text-lg font-bold text-brand-900">Validar quién reclama</h2>
              </div>

              <div className="mt-4 space-y-2">
                {[
                  { value: 'BENEFICIARIO' as const, title: 'Reclama el beneficiario', desc: 'Debe coincidir el documento del beneficiario.' },
                  { value: 'APODERADO' as const, title: 'Reclama el apoderado', desc: 'Debe estar asociado y autorizado.' },
                ].map((opt) => {
                  const active = claimantType === opt.value;
                  return (
                    <label
                      key={opt.value}
                      className={cn(
                        'flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 transition',
                        active ? 'border-brand-600 bg-brand-50/60 ring-1 ring-brand-600/20' : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50',
                      )}
                    >
                      <input
                        type="radio"
                        name="claimantType"
                        className="mt-0.5 h-4 w-4 accent-brand-700"
                        checked={active}
                        onChange={() => {
                          setClaimantType(opt.value);
                          setClaimantDoc(opt.value === 'BENEFICIARIO' ? data.beneficiary!.document : '');
                          setPayErr('');
                        }}
                      />
                      <span>
                        <span className="block text-sm font-semibold text-slate-800">{opt.title}</span>
                        <span className="block text-xs text-slate-500">{opt.desc}</span>
                      </span>
                    </label>
                  );
                })}
              </div>

              <div className="mt-4">
                <Field label="Documento de quien reclama">
                  <TextInput
                    inputMode="numeric"
                    value={claimantDoc}
                    onChange={(e) => setClaimantDoc(e.target.value)}
                    placeholder="Ingrese el documento"
                  />
                </Field>
              </div>

              <div
                className={cn(
                  'mt-4 rounded-xl border p-4',
                  validation?.tone === 'green' && 'border-accent-600/25 bg-accent-50',
                  validation?.tone === 'red' && 'border-red-200 bg-red-50',
                  validation?.tone === 'amber' && 'border-amber-200 bg-amber-50',
                  !validation?.tone && 'border-slate-200 bg-slate-50',
                )}
              >
                <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Resultado de validación</p>
                <div className="mt-1.5">
                  <Badge tone={validation?.tone || 'slate'}>
                    {validation?.tone === 'green' && <CheckCircleIcon size={14} />}
                    {validation?.tone === 'red' && <XCircleIcon size={14} />}
                    {validation?.tone === 'amber' && <AlertIcon size={14} />}
                    {validation?.label || 'Sin validar'}
                  </Badge>
                </div>
                <p className="mt-2 text-sm leading-relaxed text-slate-700">
                  {validation?.detail || 'Seleccione quién reclama e ingrese el documento.'}
                </p>
              </div>
            </Card>

            <Card className="p-5">
              <div className="flex items-center gap-2">
                <ReceiptIcon size={19} className="text-brand-700" />
                <h2 className="text-lg font-bold text-brand-900">Registrar pago</h2>
              </div>

              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <Field label="Periodo / ciclo">
                  <TextInput placeholder="Ej: 2026-05" value={period} onChange={(e) => setPeriod(e.target.value)} />
                </Field>
                <Field label="Fecha del pago">
                  <TextInput type="date" value={paymentDate} onChange={(e) => setPaymentDate(e.target.value)} />
                </Field>
              </div>

              <p className="mt-3 text-xs text-slate-500">La asesora que registra se toma de la sesión actual.</p>

              {payErr && <div className="mt-3"><Alert tone="red">{payErr}</Alert></div>}
              {payMsg && (
                <div className="mt-3">
                  <Alert tone="green" title="Pago registrado">
                    {payMsg}
                  </Alert>
                </div>
              )}

              <Button
                variant="success"
                size="lg"
                onClick={openConfirm}
                disabled={!validation?.ok || paying}
                className="mt-4 w-full"
              >
                {paying ? <Spinner className="h-4 w-4" /> : <CheckCircleIcon size={19} />}
                {paying ? 'Registrando...' : 'Registrar pago'}
              </Button>

              {!validation?.ok && (
                <p className="mt-2 text-center text-xs text-slate-500">El botón se habilita solo cuando la validación es satisfactoria.</p>
              )}
            </Card>
          </div>
        </div>
      )}

      {/* Confirmación */}
      <Modal
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        title="Confirmar registro de pago"
        description="Revise los datos antes de guardar. Esta acción no se puede deshacer."
        footer={
          <>
            <Button variant="outline" onClick={() => setConfirmOpen(false)}>Cancelar</Button>
            <Button variant="success" onClick={registerPayment} loading={paying}>
              <CheckCircleIcon size={18} /> Confirmar pago
            </Button>
          </>
        }
      >
        {data?.beneficiary && (
          <dl className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 text-sm">
            {[
              ['Beneficiario', data.beneficiary.fullName],
              ['Documento', data.beneficiary.document],
              ['Periodo', period.trim()],
              ['Fecha de pago', new Date(`${paymentDate}T00:00:00`).toLocaleDateString('es-CO')],
              ['Reclamante', claimantType === 'BENEFICIARIO' ? 'Beneficiario' : 'Apoderado'],
              ['Documento reclamante', claimantDoc.trim()],
            ].map(([k, v]) => (
              <div key={k} className="flex items-center justify-between gap-4 px-4 py-2.5">
                <dt className="text-slate-500">{k}</dt>
                <dd className="text-right font-semibold text-slate-800">{v}</dd>
              </div>
            ))}
          </dl>
        )}
      </Modal>
    </div>
  );
}
