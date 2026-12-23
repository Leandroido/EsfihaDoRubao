import { beforeEach, describe, expect, it } from 'vitest';
import {
  appendOrderTab,
  closeOrderTab,
  EMPTY_ORDER_TABS_STATE,
  getOrderTabTitle,
  loadOrderTabsState,
  ORDER_TABS_STORAGE_KEY,
  saveOrderTabsState,
  updateOrderTabDraft,
} from './orderTabsHelpers';

describe('orderTabsHelpers', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('cria abas com nome do cliente ou fallback sequencial Pedido 1, Pedido 2', () => {
    const s1 = appendOrderTab(EMPTY_ORDER_TABS_STATE, '');
    expect(s1.tabs).toHaveLength(1);
    expect(getOrderTabTitle(s1.tabs[0])).toBe('Pedido 1');

    const s2 = appendOrderTab(s1, '  Maria  ');
    expect(s2.tabs).toHaveLength(2);
    expect(s2.activeTabId).toBe(s2.tabs[1].id);
    expect(getOrderTabTitle(s2.tabs[1])).toBe('Maria');
  });

  it('sincroniza título ao editar customerName e usa fallback ao limpar', () => {
    const s1 = appendOrderTab(EMPTY_ORDER_TABS_STATE, 'Carlos');
    const tabId = s1.tabs[0].id;
    const renamed = updateOrderTabDraft(s1, tabId, (d) => ({ ...d, customerName: 'Ana Paula' }));
    expect(getOrderTabTitle(renamed.tabs[0])).toBe('Ana Paula');

    const cleared = updateOrderTabDraft(renamed, tabId, (d) => ({ ...d, customerName: '   ' }));
    expect(getOrderTabTitle(cleared.tabs[0])).toBe('Pedido 1');
  });

  it('fecha aba ativa selecionando a vizinha e reinicia sequência ao fechar a última', () => {
    const s1 = appendOrderTab(EMPTY_ORDER_TABS_STATE, 'A');
    const s2 = appendOrderTab(s1, 'B');
    const afterCloseActive = closeOrderTab(s2, s2.tabs[1].id);
    expect(afterCloseActive.tabs).toHaveLength(1);
    expect(afterCloseActive.activeTabId).toBe(s1.tabs[0].id);

    const afterCloseLast = closeOrderTab(afterCloseActive, afterCloseActive.tabs[0].id);
    expect(afterCloseLast).toEqual(EMPTY_ORDER_TABS_STATE);
  });

  it('salva e recarrega o estado em localStorage com segurança contra JSON inválido', () => {
    const state = appendOrderTab(EMPTY_ORDER_TABS_STATE, 'João');
    saveOrderTabsState(state, ORDER_TABS_STORAGE_KEY);
    expect(loadOrderTabsState(ORDER_TABS_STORAGE_KEY).tabs).toHaveLength(1);
    expect(getOrderTabTitle(loadOrderTabsState(ORDER_TABS_STORAGE_KEY).tabs[0])).toBe('João');

    localStorage.setItem('broken', '{invalido');
    expect(loadOrderTabsState('broken')).toEqual(EMPTY_ORDER_TABS_STATE);
  });
});
