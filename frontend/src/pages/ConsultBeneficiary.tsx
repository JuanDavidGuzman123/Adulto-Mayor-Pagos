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
import { Alert, Badge, Button, Card, Field, Modal, Spinner, TextInput, cn } from '../components/ui';
import type { BeneficiaryResult } from '../types';

const EXTRA_LABELS: Record<string, string> = {
  primer_nombre: 'Primer nombre',
  segundo_nombre: 'Segundo nombre',
  primer_apellido: 'Primer apellido',
  segundo_apellido: 'Segundo apellido',
  tipo_de_documento: 'Tipo de documento',
  numero_de_cedula_sin_separador_de_miles: 'Número de cédula',
  numero_de_cedula: 'Número de cédula',
  municipio: 'Municipio',
  departamento: 'Departamento',
  direccion_regional: 'Dirección regional',
  codigo_dane: 'Código DANE',
  asesor_nacional: 'Asesor nacional',
  no: 'No.',
};

function prettyLabel(key: string) {
  if (EXTRA_LABELS[key]) return EXTRA_LABELS[key];
  return key
    .replace(/_/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^\w/, (c) => c.toUpperCase());
}

function ExtraData({
  extra,
  exclude,
}: {
  extra?: Record<string, unknown> | null;
  exclude?: string[];
}) {
  if (!extra) return null;
  const skip = new Set(exclude || []);
  const entries = Object.entries(extra).filter(([k, v]) => !skip.has(k) && v !== null && v !== '' && v !== undefined);
  if (entries.length === 0) return null;
  return (
    <dl className="mt-3 grid gap-2 sm:grid-cols-2">
      {entries.map(([k, v]) => (
        <div key={k} className="rounded-lg border border-slate-100 bg-slate-50 px-3 py-2">
          <dt className="text-[11px] font-medium uppercase tracking-wide text-slate-500">{prettyLabel(k)}</dt>
          <dd className="mt-0.5 text-sm font-medium text-slate-800 break-words">{String(v)}</dd>
        </div>
      ))}
    </dl>
  );
}

export function ConsultBeneficiaryPage() {
  const [params] = useSearchParams();
  const [documento, setDocumento] = useState(params.get('documento') || '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [data, setData] = useState<BeneficiaryResult | null>(null);

  const [claimantDoc, setClaimantDoc] = useState('');
  const [claimantIsProxy, setClaimantIsProxy] = useState<'SI' | 'NO'>('SI');
  const [paymentDate, setPaymentDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [payMsg, setPayMsg] = useState('');
  const [payErr, setPayErr] = useState('');
  const [paying, setPaying] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectMsg, setRejectMsg] = useState('');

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
        // El pago solo lo puede reclamar un apoderado.
        setClaimantDoc(res.beneficiary?.proxies?.[0]?.document || '');
        setClaimantIsProxy('SI');
        setRejectMsg('');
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

    if (claimantIsProxy === 'NO') {
      return {
        ok: false,
        reject: true,
        label: 'Pago rechazado',
        detail: 'La persona que reclama NO es el apoderado. El pago no se puede registrar.',
        tone: 'red' as const,
      };
    }

    if (!doc) {
      return { ok: false, reject: false, label: 'Falta documento', detail: 'Ingrese el documento del apoderado que reclama.', tone: 'amber' as const };
    }

    const proxy = b.proxies.find((p) => p.document === doc);
    if (!proxy) {
      return {
        ok: false,
        reject: true,
        label: 'Pago rechazado',
        detail: 'El documento no corresponde a un apoderado asociado a este beneficiario. No se puede registrar el pago.',
        tone: 'red' as const,
      };
    }
    if (proxy.isAuthorized === false) {
      return {
        ok: false,
        reject: true,
        label: 'Pago rechazado',
        detail: 'El apoderado está asociado, pero no tiene autorización vigente. No se puede registrar el pago.',
        tone: 'red' as const,
      };
    }
    if (proxy.isAuthorized === null) {
      return {
        ok: true,
        reject: false,
        label: 'Habilitado para reclamar',
        detail: 'El apoderado está asociado y el documento coincide. No hay dato de vigencia en la base: verifique físicamente la autorización.',
        tone: 'green' as const,
      };
    }
    return {
      ok: true,
      reject: false,
      label: 'Habilitado para reclamar',
      detail: 'El apoderado está asociado y tiene autorización vigente.',
      tone: 'green' as const,
    };
  }, [data, claimantDoc, claimantIsProxy]);

  const onSubmitSearch = (e: FormEvent) => {
    e.preventDefault();
    search();
  };

  const openConfirm = () => {
    if (!data?.beneficiary) return;
    if (validation?.reject) {
      setPayErr('');
      setPayMsg('');
      setRejectMsg(validation.detail);
      setRejectOpen(true);
      return;
    }
    if (!validation?.ok) return;
    if (!paymentDate) {
      setPayErr('Seleccione la fecha de pago.');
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
          paymentDate,
          claimantType: 'APODERADO',
          claimantDocument: claimantDoc.trim(),
        }),
      });
      await search(data.beneficiary.document);
      setPayMsg('Pago registrado correctamente.');
    } catch (err: any) {
      setPayErr(err.message || 'No se pudo registrar el pago');
    } finally {
      setPaying(false);
    }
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
        <p className="mt-1 text-sm text-slate-600">Busque por documento, valide el apoderado que reclama y registre el pago si corresponde.</p>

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
                <Badge tone={data.beneficiary.proxies.length > 0 ? 'green' : 'amber'}>
                  {data.beneficiary.proxies.length > 0 ? <CheckCircleIcon size={14} /> : <AlertIcon size={14} />}
                  {data.beneficiary.proxies.length > 0 ? 'Con apoderado' : 'Sin apoderado'}
                </Badge>
              </div>

              <div className="grid gap-3 p-5 sm:grid-cols-2">
                <div className="rounded-xl bg-slate-50 p-4">
                  <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Apoderados registrados</p>
                  <p className="mt-1 font-semibold text-slate-800">{data.beneficiary.proxies.length}</p>
                </div>
                <div className="rounded-xl bg-slate-50 p-4">
                  <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Pagos registrados</p>
                  <p className="mt-1 font-semibold text-slate-800">{data.beneficiary.recentPayments.length}</p>
                </div>
              </div>

              <div className="border-t border-slate-100 p-5">
                <div className="flex items-center gap-2">
                  <UserIcon size={18} className="text-slate-400" />
                  <h3 className="font-semibold text-brand-900">Datos del beneficiario</h3>
                </div>
                <ExtraData extra={data.beneficiary.extra} />
                {!data.beneficiary.extra && <p className="mt-2 text-sm text-slate-500">No hay datos adicionales importados.</p>}
              </div>

              <div className="border-t border-slate-100 p-5">
                <div className="flex items-center gap-2">
                  <UserIcon size={18} className="text-slate-400" />
                  <h3 className="font-semibold text-brand-900">Apoderado</h3>
                </div>
                {data.beneficiary.proxies.length === 0 ? (
                  <p className="mt-2 text-sm text-slate-500">No hay apoderado registrado para este beneficiario.</p>
                ) : (
                  <div className="mt-3 space-y-3">
                    {data.beneficiary.proxies.map((p) => (
                      <div key={p.id} className="rounded-xl border border-slate-200 px-4 py-3 text-sm">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <p className="font-semibold text-slate-800">{p.fullName}</p>
                            <p className="text-slate-600">Documento: {p.document}</p>
                          </div>
                          <Badge tone={p.isAuthorized === true ? 'green' : p.isAuthorized === false ? 'red' : 'amber'}>
                            {p.isAuthorized === true ? 'Autorización vigente' : p.isAuthorized === false ? 'Sin autorización' : 'Vigencia sin dato'}
                          </Badge>
                        </div>
                        <ExtraData extra={p.extra} />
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
                        <span className="font-medium text-slate-800">Pago registrado</span>
                        <span className="text-slate-600">{new Date(p.paymentDate).toLocaleDateString('es-CO')}</span>
                        <Badge tone="slate">Apoderado</Badge>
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
                <h2 className="text-lg font-bold text-brand-900">Validar apoderado</h2>
              </div>
              <p className="mt-1 text-sm text-slate-600">El pago solo puede ser reclamado por un apoderado asociado y autorizado.</p>

              <div className="mt-4 space-y-4">
                <Field label="¿La persona que reclama es el apoderado?">
                  <div className="mt-1 flex flex-wrap gap-4">
                    <label className="flex items-center gap-2 text-sm text-slate-800">
                      <input
                        type="radio"
                        name="claimantIsProxy"
                        checked={claimantIsProxy === 'SI'}
                        onChange={() => { setClaimantIsProxy('SI'); setRejectMsg(''); setPayErr(''); }}
                      />
                      Sí, es el apoderado
                    </label>
                    <label className="flex items-center gap-2 text-sm text-slate-800">
                      <input
                        type="radio"
                        name="claimantIsProxy"
                        checked={claimantIsProxy === 'NO'}
                        onChange={() => { setClaimantIsProxy('NO'); setPayMsg(''); setPayErr(''); }}
                      />
                      No es el apoderado
                    </label>
                  </div>
                </Field>

                {claimantIsProxy === 'SI' && (
                  <Field label="Documento del apoderado que reclama">
                    <TextInput
                      inputMode="numeric"
                      value={claimantDoc}
                      onChange={(e) => setClaimantDoc(e.target.value)}
                      placeholder="Ingrese el documento del apoderado"
                      list="proxy-docs"
                    />
                    <datalist id="proxy-docs">
                      {data.beneficiary.proxies.map((p) => (
                        <option key={p.id} value={p.document}>{p.fullName}</option>
                      ))}
                    </datalist>
                  </Field>
                )}

                {data.beneficiary.proxies.length === 0 && (
                  <p className="text-xs text-amber-700">Este beneficiario no tiene apoderados registrados; no es posible registrar el pago.</p>
                )}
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
                  {validation?.detail || 'Ingrese el documento del apoderado que reclama.'}
                </p>
              </div>
            </Card>

            <Card className="p-5">
              <div className="flex items-center gap-2">
                <ReceiptIcon size={19} className="text-brand-700" />
                <h2 className="text-lg font-bold text-brand-900">Registrar pago</h2>
              </div>

              <div className="mt-4">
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

              {rejectMsg && (
                <div className="mt-3">
                  <Alert tone="red" title="Pago rechazado">
                    {rejectMsg}
                  </Alert>
                </div>
              )}

              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <Button
                  variant="outline"
                  size="lg"
                  onClick={openConfirm}
                  disabled={!validation?.reject || paying}
                  className="w-full border-red-200 text-red-700 hover:bg-red-50"
                >
                  <XCircleIcon size={19} />
                  Rechazar pago
                </Button>
                <Button
                  variant="success"
                  size="lg"
                  onClick={openConfirm}
                  disabled={!validation?.ok || paying}
                  className="w-full"
                >
                  {paying ? <Spinner className="h-4 w-4" /> : <CheckCircleIcon size={19} />}
                  {paying ? 'Registrando...' : 'Registrar pago'}
                </Button>
              </div>

              {!validation?.ok && !validation?.reject && (
                <p className="mt-2 text-center text-xs text-slate-500">Ingrese/valide los datos del apoderado para registrar, o marque que no es el apoderado para rechazar.</p>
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
              ['Fecha de pago', new Date(`${paymentDate}T00:00:00`).toLocaleDateString('es-CO')],
              ['Reclamante', 'Apoderado'],
              ['Documento apoderado', claimantDoc.trim()],
            ].map(([k, v]) => (
              <div key={k} className="flex items-center justify-between gap-4 px-4 py-2.5">
                <dt className="text-slate-500">{k}</dt>
                <dd className="text-right font-semibold text-slate-800">{v}</dd>
              </div>
            ))}
          </dl>
        )}

      </Modal>

      {/* Rechazo */}
      <Modal
        open={rejectOpen}
        onClose={() => setRejectOpen(false)}
        title="Rechazar pago"
        description="Confirme que el pago no puede realizarse porque la persona no es el apoderado autorizado."
        footer={
          <>
            <Button variant="outline" onClick={() => setRejectOpen(false)}>Volver</Button>
            <Button
              variant="danger"
              onClick={() => {
                setRejectOpen(false);
                setPayMsg('');
                setRejectMsg(validation?.detail || 'Pago rechazado: la persona no es el apoderado asociado/autorizado.');
              }}
            >
              <XCircleIcon size={18} /> Confirmar rechazo
            </Button>
          </>
        }
      >
        {data?.beneficiary && (
          <div className="space-y-3">
            <Alert tone="red" title="No se registrará el pago">
              {validation?.detail || 'La persona que reclama no es el apoderado. El pago no puede registrarse.'}
            </Alert>
            <dl className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 text-sm">
              {[
                ['Beneficiario', data.beneficiary.fullName],
                ['Documento beneficiario', data.beneficiary.document],
                ['Motivo', claimantIsProxy === 'NO' ? 'No es el apoderado' : 'Documento no corresponde a apoderado autorizado'],
                ['Documento presentado', claimantDoc.trim() || '—'],
              ].map(([k, v]) => (
                <div key={k} className="flex items-center justify-between gap-4 px-4 py-2.5">
                  <dt className="text-slate-500">{k}</dt>
                  <dd className="text-right font-semibold text-slate-800">{v}</dd>
                </div>
              ))}
            </dl>
          </div>
        )}
      </Modal>
    </div>
  );
}
