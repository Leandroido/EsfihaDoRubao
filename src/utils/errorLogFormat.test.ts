import { describe, expect, it } from 'vitest';
import {
  describeFirestoreErrorCause,
  formatAllErrorLogs,
  formatSingleErrorLog,
} from './errorLogFormat';

describe('errorLogFormat', () => {
  it('formata cópia individual e completa com cabeçalho e detalhes', () => {
    const first = {
      id: '1', timestamp: '2026-12-28T14:00:00.000Z',
      source: 'firestore' as const, message: 'Falha 1', details: '{"code":"permission-denied"}',
    };
    const second = {
      id: '2', timestamp: '2026-12-28T14:01:00.000Z',
      source: 'app' as const, message: 'Falha 2', details: '',
    };
    expect(formatSingleErrorLog(first)).toContain('(Banco de dados) Falha 1\n{"code":"permission-denied"}');
    expect(formatSingleErrorLog(second)).toBe('[2026-12-28T14:01:00.000Z] (Aplicativo) Falha 2');
    expect(formatAllErrorLogs([first, second])).toContain('\n\n---\n\n');
  });

  it('gera diagnóstico específico para falhas de invitedUsers, JWT e ruleChecks', () => {
    expect(
      describeFirestoreErrorCause('permission-denied', 'Missing', {
        invitedUserServer: { exists: false },
      }),
    ).toContain('invitedUsers');

    expect(
      describeFirestoreErrorCause('permission-denied', 'Missing', {
        tokenClaims: { emailVerified: false, signInProvider: 'password' },
        ruleChecks: { appOk: false, totalsOk: true },
      }),
    ).toContain('email_verified=true');

    expect(
      describeFirestoreErrorCause('permission-denied', 'Missing', {
        invitedUserServer: { exists: true, active: true },
        ruleChecks: { appOk: true, totalsOk: true },
      }),
    ).toContain('checagens locais e invitedUsers aprovadas');
  });
});
