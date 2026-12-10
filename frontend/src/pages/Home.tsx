import { FormEvent, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { AlertIcon, CheckCircleIcon, IdIcon, ReceiptIcon, SearchIcon, ShieldIcon } from '../components/Icons';
import { Button, Card } from '../components/ui';

export function HomePage() {
  const [doc, setDoc] = useState('');
  const nav = useNavigate();
  const { user } = useAuth();
  const firstName = user?.fullName?.split(' ')[0] || '';

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const v = doc.trim();
    if (v) nav(`/consultar?documento=${encodeURIComponent(v)}`);
  };

  const today = new Date().toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm capitalize text-slate-500">{today}</p>
        <h1 className="mt-0.5 text-2xl font-bold text-brand-900">Hola{firstName ? `, ${firstName}` : ''}</h1>
        <p className="mt-1 text-sm text-slate-600">Consulta un beneficiario y registra su pago de forma rápida y segura.</p>
      </div>

      {/* Buscador principal */}
      <div className="relative overflow-hidden rounded-2xl bg-brand-900 p-6 shadow-lift sm:p-8">
        <div className="pointer-events-none absolute -right-16 -top-20 h-72 w-72 rounded-full bg-accent-600/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 left-1/3 h-72 w-72 rounded-full bg-brand-600/20 blur-3xl" />

        <div className="relative">
          <div className="flex items-center gap-2 text-accent-500">
            <SearchIcon size={18} />
            <span className="text-xs font-semibold uppercase tracking-wider">Consulta rápida</span>
          </div>
          <h2 className="mt-2 text-xl font-bold text-white sm:text-2xl">Buscar beneficiario por documento</h2>
          <p className="mt-1 max-w-xl text-sm text-slate-300">
            Ingrese el número de documento para validar quién puede reclamar y registrar el pago.
          </p>

          <form onSubmit={submit} className="mt-5 flex flex-col gap-3 sm:flex-row">
            <input
              className="w-full flex-1 rounded-xl border border-white/10 bg-white px-4 py-3.5 text-lg font-medium text-slate-900 shadow-sm outline-none placeholder:font-normal placeholder:text-slate-400 focus:ring-4 focus:ring-accent-500/30"
              placeholder="Número de documento del beneficiario"
              value={doc}
              onChange={(e) => setDoc(e.target.value)}
              inputMode="numeric"
              autoFocus
            />
            <Button type="submit" variant="success" size="lg" className="shrink-0 px-7">
              <SearchIcon size={19} /> Consultar
            </Button>
          </form>
        </div>
      </div>

      {/* Pasos */}
      <div className="grid gap-4 md:grid-cols-3">
        {[
          {
            icon: <IdIcon size={22} />,
            title: '1. Consultar',
            text: 'Busque al beneficiario por documento y revise su estado y datos del apoderado.',
          },
          {
            icon: <ShieldIcon size={22} />,
            title: '2. Validar',
            text: 'Confirme si reclama el beneficiario o su apoderado y verifique el documento físico.',
          },
          {
            icon: <ReceiptIcon size={22} />,
            title: '3. Registrar',
            text: 'Registre el pago solo cuando la validación sea satisfactoria.',
          },
        ].map((step) => (
          <Card key={step.title} className="p-5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent-50 text-accent-700">{step.icon}</div>
            <h3 className="mt-3 font-semibold text-brand-900">{step.title}</h3>
            <p className="mt-1 text-sm leading-relaxed text-slate-600">{step.text}</p>
          </Card>
        ))}
      </div>

      <div className="flex flex-col gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3.5 text-sm text-amber-900 sm:flex-row sm:items-center">
        <AlertIcon size={19} className="shrink-0 text-amber-600" />
        <p>
          <span className="font-semibold">Importante:</span> la coincidencia del número de documento no sustituye la
          verificación física del documento de identidad de la persona presente.
        </p>
      </div>

      <div className="flex items-start gap-2 rounded-xl border border-accent-600/15 bg-accent-50 px-4 py-3 text-sm text-accent-700">
        <CheckCircleIcon size={19} className="mt-0.5 shrink-0" />
        <p>Cada pago queda asociado a la asesora que lo registra y no se permite duplicarlo para el mismo periodo.</p>
      </div>
    </div>
  );
}
