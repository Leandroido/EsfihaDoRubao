import { useEffect, useState } from 'react';
import { ChevronDown, ChevronUp, ClipboardCopy, ScrollText, Trash2 } from 'lucide-react';
import {
  clearErrorLogs,
  getErrorLogs,
  subscribeErrorLogs,
  type ErrorLogEntry,
  type ErrorLogSource,
} from '@/src/services/errorLogService';

const SOURCE_LABELS: Record<ErrorLogSource, string> = {
  auth: 'Autenticação',
  firestore: 'Banco de dados',
  interface: 'Interface',
  app: 'Aplicativo',
};

function formatTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

/** Card em Configurações que exibe o registro local de logs detalhados (erros técnicos). */
export function ErrorLogCard() {
  const [logs, setLogs] = useState<ErrorLogEntry[]>(() => getErrorLogs());
  const [expanded, setExpanded] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setLogs(getErrorLogs());
    return subscribeErrorLogs(() => setLogs(getErrorLogs()));
  }, []);

  const handleCopy = async () => {
    if (logs.length === 0) return;
    const text = logs
      .map(
        (entry) =>
          `[${entry.timestamp}] (${SOURCE_LABELS[entry.source]}) ${entry.message}\n${entry.details}`,
      )
      .join('\n\n---\n\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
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
                onClick={() => void handleCopy()}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#E6E2DC] bg-[#FAF9F6] px-2.5 py-1.5 text-xs font-semibold text-[#1E1916] transition-colors hover:bg-[#F0EEE8]"
              >
                <ClipboardCopy className="h-3.5 w-3.5" />
                {copied ? 'Copiado' : 'Copiar'}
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
              {logs.map((entry) => (
                <li
                  key={entry.id}
                  className="rounded-xl border border-[#E6E2DC] bg-[#FAF9F6] p-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] text-[#5C534E]">
                    <span className="font-semibold text-[#962610]">{SOURCE_LABELS[entry.source]}</span>
                    <span className="font-mono">{formatTimestamp(entry.timestamp)}</span>
                  </div>
                  <p className="mt-1 text-xs font-semibold text-[#1E1916]">{entry.message}</p>
                  {entry.details && (
                    <pre className="mt-2 overflow-x-auto whitespace-pre-wrap break-all rounded-lg bg-white p-2 font-mono text-[11px] leading-snug text-[#44403C]">
                      {entry.details}
                    </pre>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}
