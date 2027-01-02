# Estrutura e Padrão de Testes — Esfiha do Rubão

Resumo da estratégia enxuta de testes automatizados (Vitest + React Testing Library + user-event).

## 1. Filosofia e Regras Rígidas

- **Pirâmide Enxuta (Sem Pulverização):**
  - `src/utils/*.test.ts` e `src/services/*.test.ts`: testes unitários puros em Node (e `jsdom` para `nfeXmlParser.test.ts` com `DOMParser`), cobrindo cálculos em centavos `*Cents`, normalização unitária em `purchaseNoteValidation.test.ts`, parser de cupom fiscal (`receiptTextParser.test.ts`), validação completa de arrays (`arrayValidation.test.ts`), mappers, regras de negócio e chamadas mockadas do Firebase/ViaCEP.
  - `tests/ui/*.test.tsx`: testes de fluxo de tela inteira simulando o usuário real (carregamento, digitação, teclado, cliques, modais e envio). Não criar arquivos `.test.tsx` isolados para subcomponentes visuais.
  - `tests/security/firestore.rules.test.ts`: invariantes financeiros, whitelist (`hasOnly`), campos opcionais de `ingredients` (`supplierAliases`, `lastBrand`), `purchaseNotes` e `ingredientPriceHistory` (`brand`, `packageQuantity`, `packageUnit`, `totalPriceCents`), trava de turno aberto em `orders` e em `dailyOrderCounters` (`create` e `update` exigindo `isShiftOpenForDate`), imutabilidade de `customerName`/`customerPhone` ao editar pedidos **`a_prazo`** em `em_preparo`, unicidade `${operationDate}_${staffMemberId}` e alternância bidirecional de `active` pelo admin em `dailyStaff`, leitura de `motoboy`/`esfiheiro` por atendentes (`canReadDailyStaff`), higienização na reabertura e regras de acesso de `firestore.rules`.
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
- `NewOrderPage.test.tsx`: busca por código/nome, teclado (`↑↓←→`, `Enter`, `Tab`, `Ctrl+Enter`), abas em `localStorage`, previsão automática da bancada considerando apenas esfiheiros ativos, troco, brinde, **99/iFood** (desconto automático) e **A prazo** (trava de nome por `phoneKey`).
- `OrdersQueuePage.test.tsx`: fila do dia, indicador e controle de **Turno Operacional** (`OpenShiftModal`, `CloseShiftConfirmModal`, `activeOperationDate`), indicador automático `Bancada: X esfiheiro(s)`, contador de motoboys ativos no botão **Taxas**, montagem de **Equipe do Dia** (`dailyStaff`) na abertura, bordas de tempo de espera, despacho de motoboy (inclusive **"Despachar sem motoboy"** com 0 ativos), WhatsApp/PIX/Maps e bloqueio de ações exclusivas para administradores.
- `CatalogPage.test.tsx`: produtos e combos, recadastro por centenas, ingredientes compostos, notas de compra com busca dinâmica sem acento, cadastro rápido na linha, marca/embalagem/cálculo unitário, histórico enriquecido, importação de XML NF-e e **Colar Texto Cupom** (cupom SEFAZ) com revisão de vínculos e persistência de `supplierAliases`, unidades/conversões, bairros, **Equipe** e **Embalagens** (`/packagingRules`, regras por categoria, simulador e insumo vinculado).
- `ReportsPage.test.tsx`: vendas, descontos, CMV detalhado (**Custo Ingredientes** e **Custo Embalagens**), lucro bruto/líquido, **Consumo de Embalagens no Período** e baixa de contas **A prazo**.
- `SettingsPage.test.tsx`: cota Firestore, exportação/importação `.json`, parâmetros de cozinha, alinhamento de `resetOperationalDay` ao turno ativo e modais de documentação.
- `DailyStaffModal.test.tsx`, `DailyFeesModal.test.tsx`, `ReceiptPrintView.test.tsx`, `PrintPreviewModal.test.tsx`: escala de equipe do dia (`dailyStaff`) com inativação/reativação em 1 clique e edição proporcional de diária/observação, agrupamento **"Sem motoboy"** nos repasses e impressão térmica (58mm/80mm com número destacado e total por categoria).

## 4. Comandos

- `npm run test:run`: executa toda a suíte uma vez.
- `npm run test:coverage`: gera relatório de cobertura.
- `npm run check`: validação completa (`lint` -> `lint:rules` -> `check:secrets` -> `test:run` -> `build`).
