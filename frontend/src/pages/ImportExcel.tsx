import { DragEvent, FormEvent, useEffect, useRef, useState } from 'react';
import { api } from '../api/client';
import { AlertIcon, ClockIcon, FileExcelIcon, UploadIcon } from '../components/Icons';
import { Alert, Badge, Button, Card, EmptyState, StatCard, cn } from '../components/ui';

type ImportRun = {
  id: string;
  fileName: string;
  status: string;
  totalRows: number;
  processedRows: number;
  createdRows: number;
  updatedRows: number;
  errorRows: number;
  errors: Array<{ row: number; message: string }> | null;
  createdAt: string;
  finishedAt: string | null;
};

export function ImportExcelPage() {
  const [file, setFile] = useState<File | null>(null);
  const [dragging, setDragging] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<ImportRun | null>(null);
  const [last, setLast] = useState<ImportRun | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const loadLast = async () => {
    try {
      setLast(await api<ImportRun | null>('/api/imports/last'));
    } catch {
      /* sin historial */
    }
  };

  useEffect(() => {
    loadLast();
  }, []);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!file) return;
    setLoading(true);
    setError('');
    setResult(null);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await api<ImportRun>('/api/imports/beneficiaries', { method: 'POST', body: fd });
      setResult(res);
      await loadLast();
    } catch (err: any) {
      setError(err.message || 'No se pudo importar el archivo');
    } finally {
      setLoading(false);
    }
  };

  const onDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    const dropped = e.dataTransfer.files?.[0];
    if (dropped) setFile(dropped);
  };

  const statusLabel = (s: string) => {
    const map: Record<string, string> = {
      PROCESSING: 'En proceso',
      COMPLETED: 'Completada',
      COMPLETED_WITH_ERRORS: 'Completada con errores',
      FAILED: 'Falló',
    };
    return map[s] || s;
  };

  const statusTone = (s: string) => {
    if (s === 'COMPLETED') return 'green' as const;
    if (s === 'COMPLETED_WITH_ERRORS') return 'amber' as const;
    if (s === 'FAILED') return 'red' as const;
    return 'blue' as const;
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-brand-900">Importar Excel</h1>
        <p className="mt-1 text-sm text-slate-600">
          Cargue el archivo de beneficiarios y apoderados. La importación <span className="font-semibold">no elimina pagos</span> registrados.
        </p>
      </div>

      {last && (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm shadow-card">
          <ClockIcon size={18} className="text-slate-400" />
          <span className="text-slate-600">Última importación:</span>
          <span className="font-semibold text-slate-800">{new Date(last.createdAt).toLocaleString('es-CO')}</span>
          <span className="text-slate-400">•</span>
          <span className="text-slate-600">{last.fileName}</span>
          <Badge tone={statusTone(last.status)}>{statusLabel(last.status)}</Badge>
        </div>
      )}

      <Card className="p-5 sm:p-6">
        <form onSubmit={onSubmit} className="space-y-4">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={onDrop}
            onClick={() => inputRef.current?.click()}
            className={cn(
              'flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-10 text-center transition',
              dragging ? 'border-brand-600 bg-brand-50' : 'border-slate-300 bg-slate-50/60 hover:border-brand-500 hover:bg-brand-50/40',
            )}
          >
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-accent-700 shadow-card">
              <FileExcelIcon size={28} />
            </div>
            <p className="mt-3 font-semibold text-slate-800">
              {file ? file.name : 'Arrastra el archivo aquí o haz clic para seleccionarlo'}
            </p>
            <p className="mt-1 text-sm text-slate-500">Formato permitido: Excel (.xlsx). Tamaño recomendado: hasta miles de filas.</p>
            {file && (
              <Badge tone="green" className="mt-3">
                {(file.size / 1024).toFixed(1)} KB seleccionados
              </Badge>
            )}
            <input
              ref={inputRef}
              type="file"
              accept=".xlsx,.xls"
              className="hidden"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
            />
          </div>

          {error && <Alert tone="red">{error}</Alert>}

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="flex items-start gap-2 text-xs text-slate-500">
              <AlertIcon size={16} className="mt-0.5 shrink-0 text-amber-500" />
              Los nombres de columna se detectan por alias comunes. Si el Excel real usa otros encabezados, se debe ajustar el mapeo.
            </p>
            <Button type="submit" loading={loading} disabled={!file} className="shrink-0">
              {!loading && <UploadIcon size={18} />}
              {loading ? 'Importando...' : 'Importar archivo'}
            </Button>
          </div>
        </form>
      </Card>

      {result && (
        <Card className="p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-bold text-brand-900">Resumen de importación</h2>
            <Badge tone={statusTone(result.status)}>{statusLabel(result.status)}</Badge>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <StatCard label="Filas leídas" value={result.totalRows} />
            <StatCard label="Procesadas" value={result.processedRows} />
            <StatCard label="Creadas" value={result.createdRows} />
            <StatCard label="Actualizadas" value={result.updatedRows} />
            <StatCard label="Con error" value={result.errorRows} />
            <StatCard
              label="Resultado"
              value={result.errorRows === 0 ? 'OK' : 'Revisar'}
              hint={result.errorRows === 0 ? 'Sin errores' : 'Ver detalle abajo'}
            />
          </div>

          {result.errors && result.errors.length > 0 ? (
            <div className="mt-5">
              <h3 className="font-semibold text-slate-800">Errores detectados (primeros {result.errors.length})</h3>
              <div className="mt-2 max-h-64 overflow-auto rounded-xl border border-slate-200">
                <table className="min-w-full text-left text-sm">
                  <thead className="sticky top-0 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                    <tr>
                      <th className="px-4 py-2.5 font-semibold">Fila</th>
                      <th className="px-4 py-2.5 font-semibold">Detalle</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {result.errors.map((er, i) => (
                      <tr key={i} className="hover:bg-slate-50/70">
                        <td className="px-4 py-2.5 font-medium text-slate-700">{er.row || '-'}</td>
                        <td className="px-4 py-2.5 text-slate-600">{er.message}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className="mt-5">
              <EmptyState icon={<FileExcelIcon size={22} />} title="Sin errores" description="Todas las filas válidas fueron procesadas correctamente." />
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
