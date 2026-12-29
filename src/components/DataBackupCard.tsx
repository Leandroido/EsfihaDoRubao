import { useRef, useState, type ChangeEvent } from 'react';
import { Database, Download, Upload } from 'lucide-react';
import { useDatabaseSize } from '@/src/hooks/useDatabaseSize';
import { exportStoreBackup, importStoreBackup } from '@/src/services/backupService';
import { ALL_BACKUP_KEYS, type BackupCollectionKey, type BackupPayload } from '@/src/types/backup';
import { getBackupCounts, parseBackupJson, readBackupFileText, triggerJsonDownload } from '@/src/utils/backupSerializer';
import { getLocalDateIso } from '@/src/utils/date';
import { DataBackupPreview } from './DataBackupPreview';
import { DatabaseSizeIndicator } from './DatabaseSizeIndicator';

interface DataBackupCardProps { ownerId: string; }

/** Painel administrativo para exportar e importar dados da loja em .json e monitorar tamanho do banco. */
export function DataBackupCard({ ownerId }: DataBackupCardProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [exporting, setExporting] = useState(false);
  const [importing, setImporting] = useState(false);
  const [pendingPayload, setPendingPayload] = useState<BackupPayload | null>(null);
  const [selectedKeys, setSelectedKeys] = useState<BackupCollectionKey[]>([]);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const dbSize = useDatabaseSize();

  const handleExport = async () => {
    setExporting(true); setFeedback(null);
    try {
      const payload = await exportStoreBackup();
      dbSize.syncFromPayload(payload);
      const total = Object.values(getBackupCounts(payload)).reduce((acc, n) => acc + n, 0);
      triggerJsonDownload(payload, getLocalDateIso());
      setFeedback({ type: 'ok', text: `Backup exportado com ${total} ${total === 1 ? 'registro' : 'registros'}.` });
    } catch {
      setFeedback({ type: 'err', text: 'Não foi possível exportar os dados agora. Tente novamente.' });
    } finally { setExporting(false); }
  };

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.target;
    const file = input.files?.[0];
    if (!file) return;
    setFeedback(null);
    try {
      const { payload, error } = parseBackupJson(await readBackupFileText(file));
      if (error || !payload) {
        setPendingPayload(null);
        setFeedback({ type: 'err', text: error ?? 'Arquivo JSON inválido.' });
        return;
      }
      setPendingPayload(payload);
      const counts = getBackupCounts(payload);
      setSelectedKeys(ALL_BACKUP_KEYS.filter((k) => counts[k] > 0));
    } catch {
      setFeedback({ type: 'err', text: 'Não foi possível ler o arquivo selecionado.' });
    } finally { input.value = ''; }
  };

  const toggleKey = (key: BackupCollectionKey) => {
    setSelectedKeys((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));
  };

  const handleConfirmImport = async () => {
    if (!pendingPayload || selectedKeys.length === 0) return;
    setImporting(true); setFeedback(null);
    try {
      const res = await importStoreBackup(ownerId, pendingPayload, selectedKeys);
      setPendingPayload(null); setSelectedKeys([]);
      setFeedback({ type: 'ok', text: `Importação concluída: ${res.created} criado(s), ${res.updated} atualizado(s), ${res.skipped} ignorado(s).` });
    } catch {
      setFeedback({ type: 'err', text: 'Não foi possível importar os dados. Verifique o arquivo e sua conexão.' });
    } finally { setImporting(false); }
  };

  const counts = pendingPayload ? getBackupCounts(pendingPayload) : null;

  return (
    <section className="w-full max-w-full min-w-0 overflow-hidden rounded-2xl border border-[#E6E2DC] bg-white p-4 sm:p-5">
      <div className="flex items-center gap-2">
        <Database className="h-5 w-5 shrink-0 text-[#B73116]" />
        <h2 className="text-base font-bold text-[#1E1916]">Backup de Dados (.json)</h2>
      </div>
      <p className="mt-1 text-xs text-[#5C534E]">
        Exporte ou importe cardápio, ingredientes, unidades, taxas, notas, histórico, pedidos, Pix e convidados.
      </p>

      <DatabaseSizeIndicator data={dbSize.data} loading={dbSize.loading} error={dbSize.error} onRecalculate={() => void dbSize.recalculate()} />

      <div className="mt-4 flex flex-wrap gap-2.5">
        <button
          type="button" disabled={exporting || importing} onClick={() => void handleExport()}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#1E1916] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#44403C] disabled:opacity-60"
        >
          <Download className="h-4 w-4" />
          {exporting ? 'Exportando...' : 'Exportar dados (.json)'}
        </button>
        <input ref={fileInputRef} type="file" accept=".json,application/json" aria-label="Selecionar arquivo JSON para importar" onChange={(e) => void handleFileChange(e)} className="hidden" />
        <button
          type="button" disabled={exporting || importing} onClick={() => fileInputRef.current?.click()}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#E6E2DC] bg-white px-4 text-sm font-semibold text-[#1E1916] transition-colors hover:bg-[#FAF9F6] disabled:opacity-60"
        >
          <Upload className="h-4 w-4 text-[#B73116]" />
          Importar dados (.json)
        </button>
      </div>

      {pendingPayload && counts && (
        <DataBackupPreview
          allKeys={ALL_BACKUP_KEYS} counts={counts} exportedAt={pendingPayload.exportedAt} selectedKeys={selectedKeys}
          importing={importing} onToggleKey={toggleKey} onCancel={() => setPendingPayload(null)} onConfirm={() => void handleConfirmImport()}
        />
      )}

      {feedback && (
        <p role={feedback.type === 'ok' ? 'status' : 'alert'} className={`mt-3 rounded-xl px-3 py-2 text-xs font-medium ${feedback.type === 'ok' ? 'bg-emerald-50 text-emerald-900' : 'bg-[#FDF2EE] text-[#962610]'}`}>
          {feedback.text}
        </p>
      )}
    </section>
  );
}
