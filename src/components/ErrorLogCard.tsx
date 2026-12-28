import { useEffect, useState } from 'react';
import { Check, ChevronDown, ChevronUp, ClipboardCopy, ScrollText, Trash2 } from 'lucide-react';
import {
  clearErrorLogs,
  getErrorLogs,
  subscribeErrorLogs,
  type ErrorLogEntry,
} from '@/src/services/errorLogService';
import {
  formatAllErrorLogs,
  formatLogTimestamp,
  formatSingleErrorLog,
  SOURCE_LABELS,
} from '@/src/utils/errorLogFormat';

/** Card em Configurações que exibe o registro local de logs detalhados com cópia individual. */
export function ErrorLogCard() {
  const [logs, setLogs] = useState<ErrorLogEntry[]>(() => getErrorLogs());
  const [expanded, setExpanded] = useState(false);
  const [copiedTarget, setCopiedTarget] = useState<string | null>(null);

  useEffect(() => {
    setLogs(getErrorLogs());
    return subscribeErrorLogs(() => setLogs(getErrorLogs()));
  }, []);

  const copyText = async (target: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedTarget(target);
      window.setTimeout(() => setCopiedTarget((prev) => (prev === target ? null : prev)), 2000);
    } catch {
      // Sem permissão de área de transferência.
    }
  };

  return (
    <section className="w-full max-w-full min-w-0 rounded-2xl border border-[#E6E2DC] bg-white p-3.5 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ScrollText className="h-4 w-4 shrink-0 text-[#B73116]" />
          <h2 className="text-base font-bold text-[#1E1916]">Registro de logs</h2>
          <span className="rounded-md bg-[#F5F5F4] px-2 py-0.5 font-mono text-xs font-semibold text-[#5C534E]">
            {logs.length}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {logs.length > 0 && (
            <>
              <button
                type="button"
                onClick={() => void copyText('all', formatAllErrorLogs(logs))}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#E6E2DC] bg-[#FAF9F6] px-2.5 py-1.5 text-xs font-semibold text-[#1E1916] transition-colors hover:bg-[#F0EEE8]"
              >
                {copiedTarget === 'all' ? <Check className="h-3.5 w-3.5 text-emerald-700" /> : <ClipboardCopy className="h-3.5 w-3.5" />}
                {copiedTarget === 'all' ? 'Tudo copiado' : 'Copiar tudo'}
              </button>
              <button
                type="button"
                onClick={clearErrorLogs}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#E6E2DC] bg-[#FAF9F6] px-2.5 py-1.5 text-xs font-semibold text-[#962610] transition-colors hover:bg-[#FDF2EE]"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Limpar
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            aria-expanded={expanded}
            className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-[#E6E2DC] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#1E1916] transition-colors hover:bg-[#F5F5F4]"
          >
            {expanded ? 'Ocultar' : 'Ver logs'}
            {expanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>

      {expanded && (
        <div className="mt-3">
          {logs.length === 0 ? (
            <p className="rounded-xl bg-[#FAF9F6] px-3 py-4 text-center text-xs text-[#5C534E]">
              Nenhum erro registrado neste dispositivo.
            </p>
          ) : (
            <ul className="max-h-96 space-y-2.5 overflow-y-auto pr-1">
              {logs.map((entry) => {
                const isCopied = copiedTarget === entry.id;
                return (
                  <li key={entry.id} className="rounded-xl border border-[#E6E2DC] bg-[#FAF9F6] p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#5C534E]">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span className="font-semibold text-[#962610]">{SOURCE_LABELS[entry.source]}</span>
                        <span className="font-mono">{formatLogTimestamp(entry.timestamp)}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => void copyText(entry.id, formatSingleErrorLog(entry))}
                        aria-label={`Copiar log de ${formatLogTimestamp(entry.timestamp)}`}
                        className="inline-flex min-h-[30px] items-center gap-1 rounded-md border border-[#E6E2DC] bg-white px-2 py-1 text-[11px] font-semibold text-[#1E1916] transition-colors hover:bg-[#F0EEE8]"
                      >
                        {isCopied ? <Check className="h-3 w-3 text-emerald-700" /> : <ClipboardCopy className="h-3 w-3" />}
                        {isCopied ? 'Copiado' : 'Copiar'}
                      </button>
                    </div>
                    <p className="mt-1.5 text-xs font-semibold leading-snug text-[#1E1916]">{entry.message}</p>
                    {entry.details && (
                      <pre className="mt-2 overflow-x-auto whitespace-pre-wrap break-all rounded-lg bg-white p-2 font-mono text-[11px] leading-snug text-[#44403C]">
                        {entry.details}
                      </pre>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}
