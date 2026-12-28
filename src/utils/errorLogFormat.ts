import type { ErrorLogEntry, ErrorLogSource } from '@/src/services/errorLogService';

/** Rótulos legíveis para cada origem de log exibida na tela de Configurações. */
export const SOURCE_LABELS: Record<ErrorLogSource, string> = {
  auth: 'Autenticação',
  firestore: 'Banco de dados',
  interface: 'Interface',
  app: 'Aplicativo',
};

const CODE_HINTS: Record<string, string> = {
  'permission-denied': 'Operação recusada pelas regras de segurança do Firestore.',
  unauthenticated: 'Sessão de autenticação ausente ou expirada.',
  unavailable: 'Serviço do Firestore temporariamente indisponível ou sem conexão.',
  'deadline-exceeded': 'Tempo limite excedido ao aguardar resposta do servidor.',
  'invalid-argument': 'Payload contém valor ou tipo inválido para o Firestore.',
  'not-found': 'Documento alvo não encontrado no servidor.',
  'resource-exhausted': 'Cota diária do Firestore atingida.',
  'failed-precondition': 'Pré-condição do Firestore não atendida (ex.: índice ausente).',
};

/** Formata um timestamp ISO para exibição local compacta em pt-BR. */
export function formatLogTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString('pt-BR', {
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
  });
}

/** Formata um único registro de log para cópia individual na área de transferência. */
export function formatSingleErrorLog(entry: ErrorLogEntry): string {
  const header = `[${entry.timestamp}] (${SOURCE_LABELS[entry.source]}) ${entry.message}`;
  return entry.details ? `${header}\n${entry.details}` : header;
}

/** Formata todos os registros de log separados por divisor. */
export function formatAllErrorLogs(logs: ErrorLogEntry[]): string {
  return logs.map(formatSingleErrorLog).join('\n\n---\n\n');
}

function collectDiagnosticCauses(ctx?: Record<string, unknown>): string[] {
  if (!ctx) return [];
  const causes: string[] = [];
  if (ctx.online === false) causes.push('Dispositivo estava offline.');
  const invited = ctx.invitedUserServer as Record<string, unknown> | null | undefined;
  if (invited) {
    if (typeof invited.error === 'string') causes.push(`Falha ao ler invitedUsers no servidor (${invited.error}).`);
    else if (invited.exists === false) causes.push('Conta não encontrada em invitedUsers no servidor.');
    else if (invited.active !== true) causes.push(`Conta em invitedUsers com active=${String(invited.active)}.`);
  }
  const claims = ctx.tokenClaims as Record<string, unknown> | null | undefined;
  if (claims) {
    if (typeof claims.error === 'string') causes.push(`Falha ao ler claims JWT (${claims.error}).`);
    else {
      if (claims.emailVerified === false) causes.push('Token JWT sem email_verified=true.');
      if (claims.signInProvider && claims.signInProvider !== 'google.com') causes.push(`Token JWT com provedor "${String(claims.signInProvider)}" (esperado google.com).`);
      if (claims.emailMatches === false) causes.push('E-mail do token JWT diverge do usuário autenticado.');
    }
  }
  if (ctx.ownerMatchesAuth === false) causes.push('ownerId do payload diverge do UID autenticado.');
  const existing = ctx.existingOrderServer as Record<string, unknown> | null | undefined;
  if (existing) {
    if (typeof existing.error === 'string') causes.push(`Falha ao ler pedido no servidor (${existing.error}).`);
    else if (existing.exists === false) causes.push('Pedido não existe mais no servidor.');
    else if (existing.status === 'concluido' || existing.status === 'cancelado') causes.push(`Pedido está em estado terminal (${String(existing.status)}).`);
  }
  const checks = ctx.ruleChecks as Record<string, unknown> | undefined;
  if (checks) {
    const failed = Object.entries(checks).filter(([, ok]) => ok === false).map(([k]) => k);
    if (failed.length > 0) causes.push(`Falha nas validações locais: ${failed.join(', ')}.`);
  }
  return causes;
}

/** Gera diagnóstico legível e específico em português para falhas do Firestore. */
export function describeFirestoreErrorCause(
  errorCode: string | null, rawMessage: string, debugContext?: Record<string, unknown>,
): string {
  const code = (errorCode ?? '').toLowerCase();
  const baseHint = CODE_HINTS[code] ?? (rawMessage.toLowerCase().includes('insufficient permissions') ? CODE_HINTS['permission-denied'] : '');
  const specific = collectDiagnosticCauses(debugContext);
  if (specific.length > 0) return specific.join(' ');
  if (code === 'permission-denied' || baseHint === CODE_HINTS['permission-denied']) {
    return debugContext
      ? 'Recusado pelas regras do Firestore mesmo com as checagens locais e invitedUsers aprovadas (verifique regras publicadas ou cláusula específica de firestore.rules).'
      : CODE_HINTS['permission-denied'];
  }
  return baseHint || rawMessage;
}
