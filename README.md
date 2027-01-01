# Esfiha do Rubão

## 1. Visão Geral
Aplicativo **PWA** (instalável no PC e no celular) focado no registro manual, organização da fila do dia e impressão térmica rápida (58mm/80mm) de pedidos de delivery, com identidade visual baseada na logo oficial **Esfiha do Rubão** (`#B73116` e `#FFDE00`). O acesso é restrito a contas **Google** previamente convidadas pelo administrador.

## 2. Como Rodar e Testar
- **Instalar dependências:** `npm install`
- **Desenvolvimento (porta 3000):** `npm run dev`
- **Build de produção:** `npm run build`
- **Checagem de tipos:** `npm run lint`
- **Testes automatizados:** `npm run test:run`
- **Cobertura de testes:** `npm run test:coverage`
- **Verificação de segredos:** `npm run check:secrets`
- **Lint das regras Firestore:** `npm run lint:rules`
- **Validação completa (lint + lint:rules + segredos + testes + build):** `npm run check`

### Configuração do Firebase (`.env` / `firebase-applet-config.json`)
No Google AI Studio, o Firebase já é carregado automaticamente de `firebase-applet-config.json` (não é necessário cadastrar chaves na aba Secrets). Para uso local/externo, o arquivo `.env` usa as 6 variáveis essenciais (`VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID`, `VITE_FIREBASE_APP_ID`).

## 3. Arquitetura e Pastas
- `src/types/`: contratos TypeScript estritos (`auth.ts`, `backup.ts`, `catalog.ts`, `customer.ts`, `order.ts`, `report.ts`, `settings.ts`, `staff.ts`).
- `src/utils/`: cálculos puros em centavos, conversões de unidades (`unitConversion.ts`), códigos e busca de produtos (`productCode.ts`), busca e mapeamento de clientes (`customerLookup.ts`, `customerMapper.ts`), cálculos e mapeamento de equipe (`staffMath.ts`, `staffMapper.ts`), datas, formatação, relatórios (`reportMath.ts`), resumo para WhatsApp (`whatsappSummary.ts`), backup JSON (`backupSerializer.ts`, `backupSanitizers.ts`, `backupExtraSanitizers.ts`, `backupOrderSanitizer.ts`), mappers (`orderMapper.ts`, `productMapper.ts`, `ingredientMapper.ts`, `purchaseNoteMapper.ts`, `unitMapper.ts`) e validação.
- `src/services/`: integração Firebase isolada (`firebaseConfig.ts`, `authService.ts`, `invitedUsersService.ts`, `customerService.ts`, `ingredientService.ts`, `measurementUnitService.ts`, `unitConversionService.ts`, `purchaseNoteService.ts`, `productService.ts`, `deliveryZoneService.ts`, `staffMemberService.ts`, `dailyStaffService.ts`, `dailyStaffOps.ts`, `storeSettingsService.ts`, `orderService.ts`, `orderReportService.ts`, `backupService.ts`).
- `src/context/`: autenticação Google e verificação de convite (`AuthContext.tsx`).
- `src/hooks/`: estado de tela, múltiplas abas de rascunho em `localStorage` com flush em `visibilitychange` (`useOrderTabs.ts`), clientes (`useCustomers.ts`), equipe (`useStaffMembers.ts`, `useDailyStaff.ts`, `useReportStaff.ts`, `useDailyMotoboys.ts`), fila, catálogo, unidades/conversões (`useMeasurementUnits.ts`), notas de compra (`usePurchaseNotes.ts`), relatórios (`useSalesReport.ts`), configurações Pix (`useStoreSettings.ts`), convidados, impressão e PWA.
- `src/components/` e `src/pages/`: UI limpa baseada nas cores da marca, lançamento rápido com múltiplas abas, quantidade numérica com auto-seleção (`DraftCartItemRow`), confirmação de novo cliente a prazo (`CreditCustomerConfirmModal`), edição unitária/brinde/desconto/troco e Delivery ou Retirada, cadastros de produtos (simples/compostos), ingredientes (simples/compostos), unidades/conversões (`CatalogUnitsTab`), notas de compra e histórico (`CatalogPurchaseNotesTab`, `IngredientPriceHistoryModal`), clientes (`CatalogCustomersTab`, `CustomerFormModal`), equipe (`CatalogStaffTab`, `StaffMemberFormModal`, `DailyStaffModal`), relatórios por período (`ReportsPage`), configurações e convidados (`SettingsPage`, `InvitedUsersTab`), bloqueio (`UnauthorizedPage`) e comanda térmica (`ReceiptPrintView`).

## 4. Fluxo Principal de Dados
`Login Google -> Checagem em /invitedUsers -> Cadastros compartilhados (products / ingredients / measurementUnits / unitConversions / deliveryZones / customers / staffMembers) -> Lançamento Rápido em abas (useOrderTabs + localStorage + visibilitychange) -> Firestore (orders com snapshot e validação de cliente a prazo por phoneKey + dailyStaff) -> Fila do Dia -> Impressão Térmica (window.print())`.

## 5. Pontos de Atenção
- Todos os valores monetários são inteiros em centavos (`*Cents`).
- Clientes são indexados pelos dígitos do telefone (`phoneKey`, 8–15 dígitos). Em vendas **a prazo**, o sistema verifica se o telefone já está cadastrado: se não estiver, pede confirmação antes de cadastrar; se já estiver, mantém o nome cadastrado fixo (editável apenas em **Cadastros > Clientes**).
- Login restrito exclusivamente a `google.com` com `email_verified == true` e presença ativa em `/invitedUsers` (sem e-mails hardcoded no código ou nas regras; o administrador inicial configurado via `VITE_DEFAULT_ADMIN_EMAIL` é registrado automaticamente no Firestore na primeira entrada e protegido por `isPrimaryOwner`).
- Blindagem em `/dailyStaff`: atendentes (não administradores) leem exclusivamente registros com `where('staffRole', '==', 'motoboy')` tanto na query do cliente quanto nas regras de segurança do Firestore.
- Pedidos em estado terminal (`concluido` / `cancelado`) não podem ser reabertos; pedidos `em_preparo` podem ter dados editados com validação estrita e a exclusão de registros operacionais é restrita a administradores (`isAdmin()`).
