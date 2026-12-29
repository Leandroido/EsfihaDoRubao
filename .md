# Estrutura e Tipos de Testes — Esfiha do Rubão

Este documento consolida a arquitetura, convenções, ferramentas, métricas, categorização e o catálogo completo dos **116 arquivos** e **405 testes automatizados** do projeto **Esfiha do Rubão**.

---

## 1. Visão Geral e Filosofia de Qualidade

O projeto adota uma estratégia de testes orientada a comportamento, pragmática e defensiva, sem testes supérfluos de CSS ou detalhes internos de implementação.

- **Test Runner:** [Vitest](https://vitest.dev/) (v5.1.2) em modo multi-thread com `globals: true` e `projects` separados por ambiente:
  - Projeto `node`: executa testes puros de domínio, serviços sem DOM e regras de segurança sem overhead de navegador.
  - Projeto `jsdom` (`v31.3.0`): executa testes `*.test.tsx`, custom hooks e testes unitários/serviços dependentes de Web APIs (`localStorage`, `window`, `FileReader`, `navigator.onLine`), com setup global em `src/test/setup.ts` (`cleanup()`, `sessionStorage.clear()` e `localStorage.clear()`).
- **Princípios do AGENTS.md:**
  - **Pirâmide Enxuta (Evitar Pulverização):** Testes unitários puros (`src/utils/` e `src/services/`) para regras de negócio e chamadas mockadas; testes de fluxo de tela (`tests/ui/*.test.tsx`) cobrindo páginas inteiras simulando o usuário real (sem pulverizar testes isolados para subcomponentes que já são validados na página).
  - **Fronteira Estrita de Mock:** Em testes de UI, mockar **somente** `src/services/*` e APIs do navegador (`window.print`). Proibido mockar hooks ou componentes internos em testes de página.
  - Valores monetários são sempre inteiros em centavos (`*Cents`).
  - Vendas a prazo e integridade de clientes indexados por telefone (`phoneKey`, 8–15 dígitos).
  - Tolerância offline e persistência segura em `localStorage` para rascunhos de pedidos.

### Metas de Cobertura Pragmática (`npm run test:coverage`)
| Camada | Mínimo Exigido | Foco Principal |
| :--- | :---: | :--- |
| `src/utils/` | **90%** | Funções puras em centavos, conversões, mappers, validações e sanitizadores |
| `src/hooks/` e `src/services/` | **75%** | Múltiplas abas em localStorage, Firebase mockado e tratamento de erros (cobertos indiretamente pelos testes de página ou diretamente quando houver lógica complexa) |
| `src/components/` e `src/pages/` | **60%** | Fluxos principais com formulários, interações de teclado, modais e cálculos visíveis |

---

## 2. Métricas e Resumo Numérico dos Testes

- **Total de Arquivos de Teste:** 116 arquivos (enxugados e consolidados por página)
- **Total de Casos de Teste (`it`/`test`):** 405 testes (100% aprovados)
- **Distribuição por Camada:**
  - `src/utils/`: 45 arquivos (~172 testes)
  - `src/hooks/`: 29 arquivos (~69 testes)
  - `src/services/`: 28 arquivos (~70 testes)
  - `src/components/`: 2 arquivos (~10 testes)
  - `tests/ui/`: 11 arquivos (~80 testes consolidados)
  - `tests/security/`: 1 arquivo (~4 testes aprofundados de invariantes e limites)

---

## 3. Tipos de Testes no Projeto

### 3.1. Testes Unitários de Funções Puras de Domínio (`src/utils/*.test.ts`)
Validam cálculos matemáticos, transformações imutáveis de dados, sanitização e regras de negócio sem efeitos colaterais.
- **Cálculos Financeiros e Totais:** `orderMath.test.ts`, `currency.test.ts`, `expenseMath.test.ts`, `reportMath.test.ts`, `creditReportMath.test.ts`.
  - Subtotais, taxas de entrega, troco somente em dinheiro, descontos gerais e taxas de marketplace (**99 / iFood** com repasse e desconto calculado por `subtotal + taxa - repasse`).
- **Conversão de Unidades e Rendimento:** `unitConversion.test.ts`, `ingredientMath.test.ts`.
  - Conversão entre gramas, quilogramas, litros, mililitros, unidades, pacotes e fardos, com cálculo de custo unitário por receita.
- **Validação e Normalização de Entradas:** `validation.test.ts`, `pixKeyUtils.test.ts`, `productCode.test.ts`, `productCodeRanges.test.ts`, `purchaseNoteValidation.test.ts`.
  - Validação de chaves Pix (CPF, CNPJ, e-mail, telefone, aleatória), formatação de telefones, códigos de produtos por centenas de categoria (`001–099`, `100–199`, etc.).
- **Mappers e Transformações:** `orderMapper.test.ts`, `customerMapper.test.ts`, `productMapper.test.ts`, `ingredientMapper.test.ts`, `purchaseNoteMapper.test.ts`, `unitMapper.test.ts`, `expenseMapper.test.ts`.
  - Conversão segura entre payloads de documentos Firestore e interfaces tipadas TypeScript.
- **Serialização e Sanitização de Backup JSON:** `backupSerializer.test.ts`, `backupSanitizers.test.ts`, `backupExtraSanitizers.test.ts`, `backupOrderSanitizer.test.ts`.
  - Exportação e importação resiliente de coleções com sanitização de tipos monetários, exclusão de dados órfãos e integridade relacional.
- **Auxiliares de Tempo e Rascunho:** `orderTime.test.ts`, `date.test.ts`, `orderTabsHelpers.test.ts`, `orderTabsStorage.test.ts`, `orderDraftHelpers.test.ts`, `whatsappSummary.test.ts`.
  - Cálculo de tempo de espera com mudança de faixa (verde, amarelo, vermelho), geração de resumo para WhatsApp (omitindo valores para 99/iFood).

### 3.2. Testes de Integração de Serviços Mockados (`src/services/*.test.ts`)
Testam o isolamento da camada de persistência externa e APIs.
- **Firebase Firestore via Mocks:** `orderService.test.ts`, `orderStatusService.test.ts`, `orderMotoboyBatchService.test.ts`, `customerService.test.ts`, `productService.test.ts`, `ingredientService.test.ts`, `dailyExpenseService.test.ts`, `purchaseNoteService.test.ts`, etc.
  - Verificação de transações atômicas (`runTransaction`) para numeração diária (`dailyOrderCounters`).
  - Fallback offline transparente com enfileiramento local.
  - Lotes de escrita atômica (`writeBatch`) entre status de pedido, despesa de taxa e vínculo de motoboys.
  - Tratamento de erro padronizado via `handleFirestoreError`.
- **Paginação por Cursor:** `firestorePagination.test.ts`, `firestoreLivePagination.test.ts`.
  - Paginação eficiente sem limite de documentos na exportação e paginação progressiva de catálogos.
- **APIs Externas e Autenticação:** `authService.test.ts`, `addressLookupService.test.ts`, `firebaseConfig.test.ts`.
  - Consulta de CEP via ViaCEP com tratamento de timeout e falhas de rede.
  - Login via Google Auth e verificação de permissões do usuário em `/invitedUsers`.

### 3.3. Testes de Custom Hooks de Estado e Fluxo (`src/hooks/*.test.ts` / `*.test.tsx`)
Utilizam `renderHook` e `act` do `@testing-library/react` para validar fluxos reativos.
- **Múltiplas Abas de Pedidos em localStorage:** `useOrderTabs.test.ts`, `useNewOrderTabPrompt.test.ts`.
  - Rascunhos independentes por aba, persistência imediata, flush de segurança ao receber evento `visibilitychange` (`document.visibilityState === 'hidden'`).
  - Edição de pedidos existentes preservando números e metadados.
- **Fluxos Operacionais de Pedidos:** `useOrdersQueue.test.ts`, `useOrderMotoboyDispatch.test.ts`, `useDailyMotoboys.test.ts`, `useOrderWaitTime.test.ts`, `usePendingZoneFees.test.ts`, `useNewOrderSubmit.test.ts`.
  - Seleção de motoboys, rateio de taxas, cancelamento com estorno e sincronização de tempo de espera.
- **Lookup e Gestão de Cadastros:** `useCustomerLookup.test.ts`, `useCustomerForm.test.ts`, `useCustomers.test.ts`, `useCatalog.test.ts`, `useMeasurementUnits.test.ts`, `usePurchaseNotes.test.ts`, `useExpenseTypes.test.ts`, `useDailyExpenses.test.ts`.
  - Preenchimento preditivo do cliente ao digitar o telefone, histórico de compras e conversões dinâmicas.
- **Relatórios:** `useSalesReport.test.ts`, `useCreditSalesReport.test.ts`, `useReportExpenses.test.ts`.
  - Consolidação de totais, margem líquida, débitos a prazo pendentes e itens mais vendidos.
- **Infraestrutura e PWA:** `useOnlineStatus.test.ts`, `usePWAInstall.test.ts`, `useAutoFocus.test.tsx`, `useDatabaseSize.test.ts`.

### 3.4. Testes de Interface e Integração de Páginas (`tests/ui/*.test.tsx`)
Cobrem as páginas principais e modais com foco na jornada real e teclado do operador, evitando pulverização de testes isolados de subcomponentes.
- **Fluxo de Entrada e Controle de Acesso (`AppRoot.test.tsx`):**
  - Valida os 3 estados de entrada no `App` real com mocks apenas de `src/services/*`: usuário deslogado (`LoginPage` + `signInWithGoogle`), usuário logado sem convite (`UnauthorizedPage` + `signOutUser`) e usuário convidado ativo (acesso liberado ao painel principal).
- **Lançamento Rápido de Pedidos (`NewOrderPage.test.tsx`):**
  - Consolida integralmente toda a jornada: cardápio e busca (`CatalogPicker`), atalhos de teclado (`↑↓` para navegar, `→`/`Enter` para incluir item, busca por código, produtos indisponíveis e filtro de categorias).
  - Carrinho em rascunho (`DraftCartPanel`): auto-seleção de quantidade, bloqueio de não numéricos, ajuste de setas (`←→`), exclusão em zero, edição de valor unitário/brinde, retorno da busca via Enter.
  - Endereço e taxa (`AddressFieldsSection`): ocultação de CEP/Cidade, busca de ruas ViaCEP, cadastro e edição inline de taxas/bairros, atalhos de Tab e resolução de autopreenchimento de navegadores.
  - Vendas multicanais (**Loja**, **99**, **iFood**), desconto presumido e vendas a prazo com trava de nome cadastrado e alerta para novo cliente.
  - Alerta ao finalizar delivery com taxa zerada e atalho `Ctrl+Enter`.
- **Fila do Dia e Despacho (`OrdersQueuePage.test.tsx`):**
  - Consolida integralmente os cards de pedido (`OrderCard`): botões de status (`em_preparo` -> `saiu_para_entrega` -> `concluido`), bloqueio de conclusão direta em delivery, selos 99/iFood com valor bruto e retirada no balcão sem botões de rota.
  - Operações de clipboard: resumo para WhatsApp sem chave crua, cópia isolada de chave PIX e links completos para Google Maps e Waze com complemento e observações.
  - Reimpressão térmica de comandas e badges visuais de tempo de espera com bordas coloridas de urgência (verde/amarelo/vermelho).
  - Despacho e gestão de motoboys (`SelectMotoboyModal`): seleção manual na fila, vinculação em preparo com destaque do atual, desvinculação com dedução atômica da taxa e aviso de taxa já aplicada anteriormente.
  - Exclusão e reabertura de pedidos concluídos/a prazo restritas ao perfil de administrador.
- **Impressão Térmica de Comanda:** `ReceiptPrintView.test.tsx`, `PrintPreviewModal.test.tsx`.
  - Formatação específica para bobinas térmicas de 58mm e 80mm, ocultando dados sensíveis ou irrelevantes para entrega.
- **Cadastros (`CatalogPage.test.tsx`):**
  - Consolida integralmente as abas e modais do módulo de Cadastros: produtos (cálculo de lucro, busca por código/nome, filtros por categoria e recadastro em lote), produto composto (`ProductFormModal`), criação inline de ingrediente com `Enter` (`ProductIngredientsPicker`), ingrediente composto com rendimento (`IngredientFormModal`), notas de compra e histórico de preços, unidades e conversões com simulador, taxas de entrega com exclusão restrita a admin e gastos administrativos.
- **Relatórios e Contas a Prazo (`ReportsPage.test.tsx`):**
  - Gera relatório de vendas, descontos e lucro por período, alterna para itens vendidos e consolida na aba **A prazo** o agrupamento por cliente e a baixa com escolha da forma de pagamento.
- **Configurações, Backup e Documentação (`SettingsPage.test.tsx`):**
  - Consolida o mostrador de armazenamento Firestore (cache 12h), exportação `.json` via download do navegador, prévia/importação seletiva de backup com alerta em JSON inválido e abertura dos modais de Manual do Usuário e Mapa Técnico.
- **Modais Operacionais do Dia:** `DailyFeesModal.test.tsx`, `DailyExpensesModal.test.tsx`.

### 3.5. Testes Unitários de Componentes Isolados (`src/components/*.test.tsx`)
- `OrderWaitTimeBadge.test.tsx`: Teste de badges dinâmicos de tempo de espera com variação de cores por faixa.
- `DatabaseSizeIndicator.test.tsx`: Indicador de uso e ocupação da cota do Firestore.

### 3.6. Testes de Segurança e Invariantes do Firestore (`tests/security/firestore.rules.test.ts`)
Valida as regras de segurança declaradas em `firestore.rules`:
- **Negação Global por Padrão:** Garante presença de `allow read, write: if false;` na raiz.
- **Autenticação Obrigatória:** Requer `google.com` com `email_verified == true`.
- **Verificação de Convite:** Usuário deve existir e estar ativo em `/invitedUsers`.
- **Invariantes Financeiros e Integridade:**
  - Bloqueio de adulteração de total (`totalCents == subtotal + taxa - desconto`).
  - Rejeição de campos extras/injetados via `hasOnly`.
  - Regras específicas para apps (repasse, total igual ao lucro líquido do app).
  - Imutabilidade de histórico de notas e auditoria do teto de 1000 expressões por coleção.

---

## 4. Estrutura de Diretórios dos Testes

```text
esfiha-do-rubao/
├── src/
│   ├── test/
│   │   └── setup.ts                     # Configuração global do Vitest, cleanup e reset de storages
│   ├── components/
│   │   ├── DatabaseSizeIndicator.test.tsx
│   │   └── OrderWaitTimeBadge.test.tsx
│   ├── hooks/                           # 29 arquivos de teste de custom hooks
│   │   ├── useAddressLookup.test.ts
│   │   ├── useAutoFocus.test.tsx
│   │   ├── useCatalog.test.ts
│   │   ├── useCreditSalesReport.test.ts
│   │   ├── useCustomerForm.test.ts
│   │   ├── useCustomerLookup.test.ts
│   │   ├── useCustomers.test.ts
│   │   ├── useDailyExpenses.test.ts
│   │   ├── useDailyMotoboys.test.ts
│   │   ├── useDatabaseSize.test.ts
│   │   ├── useExpenseTypes.test.ts
│   │   ├── useInvitedUsers.test.ts
│   │   ├── useListPagination.test.ts
│   │   ├── useMeasurementUnits.test.ts
│   │   ├── useNewOrderSubmit.test.ts
│   │   ├── useNewOrderTabPrompt.test.ts
│   │   ├── useOnlineStatus.test.ts
│   │   ├── useOrderMotoboyDispatch.test.ts
│   │   ├── useOrdersQueue.test.ts
│   │   ├── useOrderTabs.test.ts
│   │   ├── useOrderWaitTime.test.ts
│   │   ├── usePendingZoneFees.test.ts
│   │   ├── usePrintOrder.test.ts
│   │   ├── usePurchaseNotes.test.ts
│   │   ├── usePWAInstall.test.ts
│   │   ├── useReportExpenses.test.ts
│   │   ├── useSalesReport.test.ts
│   │   ├── useStoreSettings.test.ts
│   │   └── useStreetSuggestionSelect.test.ts
│   ├── services/                        # 28 arquivos de teste de serviços e integrações
│   │   ├── addressLookupService.test.ts
│   │   ├── authService.test.ts
│   │   ├── backupService.test.ts
│   │   ├── customerService.test.ts
│   │   ├── dailyExpenseOps.test.ts
│   │   ├── dailyExpenseService.test.ts
│   │   ├── databaseSizeService.test.ts
│   │   ├── deliveryZoneService.test.ts
│   │   ├── errorLogService.test.ts
│   │   ├── expenseTypeService.test.ts
│   │   ├── firebaseConfig.test.ts
│   │   ├── firestoreError.test.ts
│   │   ├── firestoreLivePagination.test.ts
│   │   ├── firestorePagination.test.ts
│   │   ├── ingredientService.test.ts
│   │   ├── invitedUsersService.test.ts
│   │   ├── measurementUnitService.test.ts
│   │   ├── orderErrorDiagnostics.test.ts
│   │   ├── orderMotoboyBatchService.test.ts
│   │   ├── orderQueryService.test.ts
│   │   ├── orderReportService.test.ts
│   │   ├── orderService.test.ts
│   │   ├── orderStatusService.test.ts
│   │   ├── orderUpdateReconcile.test.ts
│   │   ├── productService.test.ts
│   │   ├── purchaseNoteService.test.ts
│   │   ├── storeSettingsService.test.ts
│   │   └── unitConversionService.test.ts
│   └── utils/                           # 45 arquivos de teste de funções puras de domínio
│       ├── addressUtils.test.ts
│       ├── backupExtraSanitizers.test.ts
│       ├── backupOrderSanitizer.test.ts
│       ├── backupSanitizers.test.ts
│       ├── backupSerializer.test.ts
│       ├── creditReportMath.test.ts
│       ├── currency.test.ts
│       ├── customerLookup.test.ts
│       ├── customerMapper.test.ts
│       ├── databaseSizeCalculator.test.ts
│       ├── date.test.ts
│       ├── errorLogFormat.test.ts
│       ├── expenseMapper.test.ts
│       ├── expenseMath.test.ts
│       ├── feesReportGroup.test.ts
│       ├── ingredientMapper.test.ts
│       ├── ingredientMath.test.ts
│       ├── markdownLines.test.ts
│       ├── motoboyDispatchActions.test.ts
│       ├── orderDraftHelpers.test.ts
│       ├── orderErrorContext.test.ts
│       ├── orderFormat.test.ts
│       ├── orderMapper.test.ts
│       ├── orderMath.test.ts
│       ├── orderSubmitError.test.ts
│       ├── orderTabsHelpers.test.ts
│       ├── orderTabsStorage.test.ts
│       ├── orderTabsSubmitHelpers.test.ts
│       ├── orderTabsZoneSync.test.ts
│       ├── orderTime.test.ts
│       ├── pixKeyUtils.test.ts
│       ├── productCode.test.ts
│       ├── productCodeRanges.test.ts
│       ├── productMapper.test.ts
│       ├── purchaseNoteMapper.test.ts
│       ├── purchaseNoteValidation.test.ts
│       ├── receiptPrintPrefs.test.ts
│       ├── reportMath.test.ts
│       ├── testPrintOrder.test.ts
│       ├── unitConversion.test.ts
│       ├── unitMapper.test.ts
│       ├── validation.test.ts
│       ├── whatsappSummary.test.ts
│       ├── zoneLookup.test.ts
│       └── zoneSelectOptions.test.ts
└── tests/
    ├── security/                        # 1 arquivo de testes de regras de segurança
    │   └── firestore.rules.test.ts
    └── ui/                              # 11 arquivos de testes de interface, páginas e modais
        ├── AppHeader.test.tsx
        ├── AppRoot.test.tsx
        ├── CatalogPage.test.tsx
        ├── DailyExpensesModal.test.tsx
        ├── DailyFeesModal.test.tsx
        ├── NewOrderPage.test.tsx
        ├── OrdersQueuePage.test.tsx
        ├── PrintPreviewModal.test.tsx
        ├── ReceiptPrintView.test.tsx
        ├── ReportsPage.test.tsx
        └── SettingsPage.test.tsx
```

---

## 5. Scripts de Execução

No terminal, os testes e checagens podem ser executados com:

- `npm run test`: Inicia o Vitest no modo interativo com recarregamento sob alteração (watch mode).
- `npm run test:run`: Executa todos os 116 arquivos de teste uma única vez em pipeline de CI/CD.
- `npm run test:coverage`: Roda a suíte completa com medição de cobertura via `@vitest/coverage-v8`.
- `npm run lint`: Checagem rigorosa de tipagem com TypeScript (`tsc --noEmit`).
- `npm run lint:rules`: Validação sintática e de segurança do arquivo `firestore.rules`.
- `npm run check:secrets`: Auditoria preventiva de segredos, chaves de API e tokens nas pastas de código e testes.
- `npm run check`: Pipeline sequencial completo (`lint` -> `lint:rules` -> `check:secrets` -> `test:run` -> `build`).
