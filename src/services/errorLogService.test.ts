import { beforeEach, describe, expect, it } from 'vitest';
import { clearErrorLogs, getErrorLogs, recordErrorLog } from './errorLogService';

describe('errorLogService', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('salva erros com ordem mais recente primeiro e permite limpar', () => {
    recordErrorLog({ source: 'auth', message: 'Erro 1', details: 'code: a' });
    recordErrorLog({ source: 'firestore', message: 'Erro 2', details: 'code: b' });

    const logs = getErrorLogs();
    expect(logs).toHaveLength(2);
    expect(logs[0].message).toBe('Erro 2');
    expect(logs[0].source).toBe('firestore');
    expect(logs[1].message).toBe('Erro 1');

    clearErrorLogs();
    expect(getErrorLogs()).toEqual([]);
  });
});
