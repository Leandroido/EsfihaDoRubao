# MAPA_TECNICO.md — Esfiha do Rubão

Índice rápido por fluxo: `Página -> Hook -> Service -> Util -> Coleção`.

## 1. Acesso, Permissões e Configurações

- **Login e Bloqueio:** `LoginPage.tsx` / `UnauthorizedPage.tsx` -> `AuthContext.tsx` -> `authService.ts`, `invitedUsersService.ts` -> Firebase Auth (`google.com`) + `/invitedUsers/{inviteEmail}`.
- **Configurações e Backup:** `SettingsPage.tsx` -> `useStoreSettings.ts`, `useInvitedUsers.ts` -> `storeSettingsService.ts`, `invitedUsersService.ts`, `backupService.ts` (`firestorePagination.ts`) -> `backupSerializer.ts`, `backupSanitizers.ts`, `backupOrderSanitizer.ts` (preserva motoboy em delivery não cancelado e `completedAt` em pedidos concluídos) -> `/settings/store`, `/settings/primaryOwner`, `/invitedUsers`.

## 2. Lançamento Rápido de Pedido

- **Tela e Abas:** `NewOrderPage.tsx` -> `useOrderTabs.ts`, `useAddressLookup.ts`, `useCustomerLookup.ts` -> `orderService.ts`, `customerService.ts`, `addressLookupService.ts` -> `orderMath.ts`, `orderMapper.ts`, `orderTabsHelpers.ts`, `customerLookup.ts`, `whatsappSummary.ts`, `currency.ts`, `validation.ts` -> `localStorage` + `/orders/{orderId}` + `/dailyOrderCounters/{operationDate}` + `/customers/{phoneKey}`.
- **Regras Críticas:** Múltiplas abas com flush em `visibilitychange`/`pagehide`; **99/iFood** oculta pagamento e calcula desconto (`subtotal + taxa - repasse`); **A prazo** confirma cliente novo ou preserva nome fixo por `phoneKey`.

## 3. Fila do Dia, Motoboys, Gastos e Impressão

- **Tela e Despacho:** `OrdersQueuePage.tsx` (importada diretamente em `App.tsx`; `ErrorBoundary.tsx` recarrega uma vez em falha de módulo dinâmico) -> `useOrdersQueue.ts` (contadores ao vivo verde/amarelo/vermelho e `nowMs` único compartilhado com os cards), `useDailyMotoboys.ts`, `useOrderMotoboyDispatch.ts` (limpa motoboy ao cancelar ou desfazer saída para entrega), `useOrderWaitTime.ts`, `usePrintOrder.ts`, `useDailyExpenses.ts` -> `orderStatusService.ts` (grava `completedAt` ao concluir e limpa `completedAt`/motoboy ao reabrir ou desfazer saída), `dailyExpenseService.ts`, `dailyExpenseOps.ts`, `expenseTypeService.ts` -> `orderTime.ts`, `expenseMath.ts`, `feesReportGroup.ts` -> `/orders/{orderId}`, `/expenseTypes/{expenseTypeId}`, `/dailyExpenses/{entryId}`.
- **Regras Críticas:** Painel `OrdersQueueHeaderStats.tsx` exibe **Total**, **≤30m**, **31–60m**, **>1h** e **OK** sem valores monetários; `OrderStatusActions.tsx` exige confirmação antes de cancelar ou **Desfazer saída** (retorna `saiu_para_entrega` para `em_preparo` limpando motoboy); tempo do pedido congela em `completedAt` (fallback `updatedAt` em legados); vínculo/troca de motoboy (inclusive em pedidos `concluido` por qualquer usuário autorizado) não altera `dailyExpenses` — o motoboy usa valor padrão/informado no lançamento; avisos diferenciados para admin/atendente quando não há motoboy no dia; fechamento `DailyFeesPrintView.tsx` exibe `Diária`, `Taxas`, `Diária + taxas` e `TOTAL GERAL`; exclusão e reabertura de pedidos concluídos/a prazo restritas a admin; impressão térmica em `ReceiptPrintView.tsx` (`58mm`/`80mm`).

## 4. Cadastros (Produtos, Insumos, Notas, Unidades, Taxas e Clientes)

- **Tela e Abas:** `CatalogPage.tsx` -> `useCatalog.ts`, `useCustomers.ts`, `useMeasurementUnits.ts`, `usePurchaseNotes.ts`, `useExpenseTypes.ts`, `useListPagination.ts` -> `productService.ts`, `ingredientService.ts`, `purchaseNoteService.ts`, `measurementUnitService.ts`, `unitConversionService.ts`, `deliveryZoneService.ts`, `customerService.ts`, `firestoreLivePagination.ts` -> `productCode.ts`, `ingredientMath.ts`, `unitConversion.ts`, `purchaseNoteValidation.ts`, `customerMapper.ts` -> `/products`, `/ingredients`, `/ingredientPriceHistory`, `/purchaseNotes`, `/measurementUnits`, `/unitConversions`, `/deliveryZones`, `/customers`, `/expenseTypes`.

## 5. Relatórios por Período

- **Tela e Cálculos:** `ReportsPage.tsx` -> `useSalesReport.ts`, `useCreditSalesReport.ts`, `useReportExpenses.ts` -> `orderReportService.ts`, `dailyExpenseService.ts` -> `reportMath.ts`, `creditReportMath.ts`, `expenseMath.ts`, `date.ts` -> `/orders`, `/products`, `/dailyExpenses`.

## 6. Identidade Visual e PWA

- **Marca:** Logo em `public/assets/aistudio/Logo_Esfiha_do_Rub_o_4981c361.jpg`; paleta `#B73116`, `#FFDE00`, `#FAF9F6` (`src/index.css`, `public/manifest.webmanifest`, `vite.config.ts`).
