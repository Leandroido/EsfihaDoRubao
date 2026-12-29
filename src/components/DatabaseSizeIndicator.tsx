import { HardDrive, RotateCcw } from 'lucide-react';
import type { DatabaseSizeInfo } from '@/src/types/databaseSize';

interface DatabaseSizeIndicatorProps {
  data: DatabaseSizeInfo | null;
  loading: boolean;
  error: string | null;
  onRecalculate: () => void;
}

function formatMeasurementDate(timestamp: number): string {
  if (!timestamp) return '';
  const d = new Date(timestamp);
  const day = String(d.getDate()).padStart(2, '0');
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const hours = String(d.getHours()).padStart(2, '0');
  const minutes = String(d.getMinutes()).padStart(2, '0');
  return `${day}/${month} às ${hours}:${minutes}`;
}

/** Mostrador administrativo do tamanho do banco em MB com indicador de cota e cache de 12 horas. */
export function DatabaseSizeIndicator({
  data,
  loading,
  error,
  onRecalculate,
}: DatabaseSizeIndicatorProps) {
  const percentNumber = data?.quotaPercent ?? 0;
  const progressWidth = Math.min(100, Math.max(percentNumber > 0 ? 1 : 0, percentNumber));

  return (
    <div className="mt-4 rounded-xl border border-[#E6E2DC] bg-[#FAF9F6] p-3.5 sm:p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <HardDrive className="h-4 w-4 text-[#B73116]" />
          <span className="text-xs font-bold uppercase tracking-wider text-[#5C534E]">
            Armazenamento do Banco (Firestore)
          </span>
          <span className="rounded-full bg-[#EAE7E1] px-2 py-0.5 text-[10px] font-medium text-[#5C534E]">
            Cache 12h
          </span>
        </div>

        <button
          type="button"
          disabled={loading}
          onClick={onRecalculate}
          aria-label="Atualizar medição do tamanho do banco"
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#E6E2DC] bg-white px-2.5 py-1 text-xs font-semibold text-[#1E1916] transition-colors hover:bg-[#F2EFE9] disabled:opacity-50"
        >
          <RotateCcw className={`h-3 w-3 text-[#B73116] ${loading ? 'animate-spin' : ''}`} />
          {loading ? 'Calculando...' : 'Recalcular'}
        </button>
      </div>

      <div className="mt-2.5 flex flex-wrap items-baseline gap-2">
        <span className="text-2xl font-black tracking-tight text-[#1E1916]">
          {loading && !data ? 'Calculando tamanho...' : (data?.sizeMbFormatted ?? '—')}
        </span>
        <span className="text-xs text-[#5C534E]">
          de {data?.quotaMb ?? 1024} MB (cota gratuita Spark)
        </span>
      </div>

      <div className="mt-2">
        <div className="flex justify-between text-[11px] font-medium text-[#5C534E]">
          <span>Uso da cota: {data?.quotaPercentFormatted ?? '0%'}</span>
          <span>{data ? `${data.totalDocuments} registros salvos` : ''}</span>
        </div>
        <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-[#E6E2DC]">
          <div
            className="h-full rounded-full bg-[#B73116] transition-all duration-300"
            style={{ width: `${progressWidth}%` }}
          />
        </div>
      </div>

      {data?.calculatedAt && (
        <p className="mt-2 text-[10px] text-[#78716C]">
          Última medição: {formatMeasurementDate(data.calculatedAt)} • O valor fica salvo em cache por 12h para poupar leituras de cota.
        </p>
      )}

      {error && (
        <p role="alert" className="mt-2 text-xs font-medium text-[#962610]">
          {error}
        </p>
      )}
    </div>
  );
}
