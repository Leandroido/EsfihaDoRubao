import { BACKUP_COLLECTION_LABELS, type BackupCollectionKey, type BackupCounts } from '@/src/types/backup';
import { formatDateBr } from '@/src/utils/date';

interface DataBackupPreviewProps {
  allKeys: BackupCollectionKey[];
  counts: BackupCounts;
  exportedAt: string;
  selectedKeys: BackupCollectionKey[];
  importing: boolean;
  onToggleKey: (key: BackupCollectionKey) => void;
  onCancel: () => void;
  onConfirm: () => void;
}

/** Prévia selecionável das coleções encontradas em um arquivo de backup JSON antes da importação. */
export function DataBackupPreview({
  allKeys,
  counts,
  exportedAt,
  selectedKeys,
  importing,
  onToggleKey,
  onCancel,
  onConfirm,
}: DataBackupPreviewProps) {
  return (
    <div className="mt-4 space-y-3 rounded-xl border border-[#E6E2DC] bg-[#FAF9F6] p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-bold text-[#1E1916]">
          Prévia da importação · Exportado em {formatDateBr(exportedAt.slice(0, 10))}
        </p>
        <button
          type="button"
          onClick={onCancel}
          className="text-xs font-semibold text-[#5C534E] hover:text-[#1E1916]"
        >
          Cancelar
        </button>
      </div>
      <div className="grid gap-1.5 sm:grid-cols-2">
        {allKeys.map((key) => {
          const count = counts[key];
          if (count === 0) return null;
          return (
            <label
              key={key}
              className="flex cursor-pointer items-center justify-between rounded-lg border border-[#E6E2DC] bg-white px-2.5 py-2 text-xs"
            >
              <span className="flex items-center gap-2 text-[#1E1916]">
                <input
                  type="checkbox"
                  checked={selectedKeys.includes(key)}
                  onChange={() => onToggleKey(key)}
                  className="h-4 w-4 accent-[#B73116]"
                />
                {BACKUP_COLLECTION_LABELS[key]}
              </span>
              <span className="font-mono font-semibold text-[#5C534E]">{count}</span>
            </label>
          );
        })}
      </div>
      <div className="flex justify-end gap-2">
        <button
          type="button"
          disabled={importing}
          onClick={onCancel}
          className="min-h-[40px] rounded-xl border border-[#E6E2DC] bg-white px-4 text-xs font-semibold text-[#1E1916]"
        >
          Cancelar
        </button>
        <button
          type="button"
          disabled={importing || selectedKeys.length === 0}
          onClick={onConfirm}
          className="min-h-[40px] rounded-xl bg-[#B73116] px-4 text-xs font-bold text-white hover:bg-[#962610] disabled:opacity-60"
        >
          {importing ? 'Importando...' : 'Confirmar importação'}
        </button>
      </div>
    </div>
  );
}
