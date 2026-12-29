# Estrutura e Padrão de Testes — Esfiha do Rubão

Resumo da estratégia enxuta de testes automatizados (Vitest + React Testing Library + user-event).

## 1. Filosofia e Regras Rígidas

- **Pirâmide Enxuta (Sem Pulverização):**
  - `src/utils/*.test.ts` e `src/services/*.test.ts`: testes unitários puros em Node (cálculos em centavos `*Cents`, mappers, regras de negócio e chamadas mockadas do Firebase/ViaCEP).
  - `tests/ui/*.test.tsx`: testes de fluxo de tela inteira simulando o usuário real (carregamento, digitação, teclado, cliques, modais e envio). Não criar arquivos `.test.tsx` isolados para subcomponentes visuais.
  - `tests/security/firestore.rules.test.ts`: invariantes financeiros, whitelist (`hasOnly`) e regras de acesso de `firestore.rules`.
- **Fronteira Estrita de Mock:** Em testes de UI (`*.test.tsx`), mockar **somente** `src/services/*` e APIs do navegador (`window.print`). É **proibido** mockar `src/hooks/*`, `src/utils/*` ou subcomponentes de `src/components/*`.
- **Isolamento:** `src/test/setup.ts` executa `cleanup()`, `localStorage.clear()` e `sessionStorage.clear()` após cada teste.

## 2. Metas de Cobertura (`npm run test:coverage`)

| Camada | Mínimo | Foco |
| :--- | :---: | :--- |
| `src/utils/` | **90%** | Regras puras em centavos, conversões, mappers e sanitizadores |
| `src/hooks/` e `src/services/` | **75%** | Abas em `localStorage`, Firebase mockado e `handleFirestoreError` |
| `src/components/` e `src/pages/` | **60%** | Formulários, teclado, modais e cálculos visíveis |

## 3. Suítes Principais de Fluxo (`tests/ui/`)

- `AppRoot.test.tsx` e `AppHeader.test.tsx`: login Google, bloqueio de não convidados (`UnauthorizedPage`) e navegação.
- `NewOrderPage.test.tsx`: busca por código/nome, teclado (`↑↓←→`, `Enter`, `Tab`, `Ctrl+Enter`), abas em `localStorage`, troco, brinde, **99/iFood** (desconto automático) e **A prazo** (trava de nome por `phoneKey`).
- `OrdersQueuePage.test.tsx`: fila do dia, bordas de tempo de espera, despacho e troca de motoboy sem alterar gastos do dia, WhatsApp/PIX/Maps e bloqueio de exclusão/reabertura para não-admin.
- `CatalogPage.test.tsx`: produtos e combos, recadastro por centenas, ingredientes compostos, notas de compra, unidades/conversões, bairros e gastos.
- `ReportsPage.test.tsx`: vendas, descontos, lucro líquido e baixa de contas **A prazo**.
- `SettingsPage.test.tsx`: cota Firestore, exportação/importação `.json` e modais de documentação.
- `DailyExpensesModal.test.tsx`, `DailyFeesModal.test.tsx`, `ReceiptPrintView.test.tsx`, `PrintPreviewModal.test.tsx`: gastos diários, repasses e impressão térmica (58mm/80mm).

## 4. Comandos

- `npm run test:run`: executa toda a suíte uma vez.
- `npm run test:coverage`: gera relatório de cobertura.
- `npm run check`: validação completa (`lint` -> `lint:rules` -> `check:secrets` -> `test:run` -> `build`).
