export type ErrorLogSource = 'auth' | 'firestore' | 'interface' | 'app';

export interface ErrorLogEntry {
  id: string;
  timestamp: string;
  source: ErrorLogSource;
  message: string;
  details: string;
}

const STORAGE_KEY = 'esfihadorubao:error-logs';
const MAX_LOGS = 50;
const listeners = new Set<() => void>();

function notifyListeners() {
  listeners.forEach((listener) => listener());
}

/** Lê os registros de erro salvos localmente (mais recentes primeiro). */
export function getErrorLogs(): ErrorLogEntry[] {
  if (typeof window === 'undefined' || typeof window.localStorage === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ErrorLogEntry[]) : [];
  } catch {
    return [];
  }
}

/** Registra um erro detalhado no log local para consulta na página Configurações. */
export function recordErrorLog(entry: Omit<ErrorLogEntry, 'id' | 'timestamp'>): void {
  if (typeof window === 'undefined' || typeof window.localStorage === 'undefined') return;
  try {
    const current = getErrorLogs();
    const nextEntry: ErrorLogEntry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      timestamp: new Date().toISOString(),
      source: entry.source,
      message: entry.message,
      details: entry.details,
    };
    const next = [nextEntry, ...current].slice(0, MAX_LOGS);
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    notifyListeners();
  } catch {
    // Evita que falhas de armazenamento impeçam o fluxo principal do app.
  }
}

/** Limpa todos os registros de erro salvos localmente. */
export function clearErrorLogs(): void {
  if (typeof window === 'undefined' || typeof window.localStorage === 'undefined') return;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
    notifyListeners();
  } catch {
    // Silencia erro de acesso ao localStorage.
  }
}

/** Assina alterações no registro local de logs. */
export function subscribeErrorLogs(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
