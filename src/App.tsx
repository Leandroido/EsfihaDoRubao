import { useState } from 'react';
import { AppHeader, type AppTab } from '@/src/components/AppHeader';
import { BottomNav } from '@/src/components/BottomNav';
import { DailyFeesModal } from '@/src/components/DailyFeesModal';
import { DailyFeesPrintView } from '@/src/components/DailyFeesPrintView';
import { ErrorBoundary } from '@/src/components/ErrorBoundary';
import { OfflineBanner } from '@/src/components/OfflineBanner';
import { PrintPreviewModal } from '@/src/components/PrintPreviewModal';
import { ReceiptPrintView } from '@/src/components/ReceiptPrintView';
import { AuthProvider, useAuth } from '@/src/context/AuthContext';
import { useCatalog } from '@/src/hooks/useCatalog';
import { useInvitedUsers } from '@/src/hooks/useInvitedUsers';
import { usePrintOrder } from '@/src/hooks/usePrintOrder';
import { useStoreSettings } from '@/src/hooks/useStoreSettings';
import { CatalogPage } from '@/src/pages/CatalogPage';
import { LoginPage } from '@/src/pages/LoginPage';
import { NewOrderPage } from '@/src/pages/NewOrderPage';
import { OrdersQueuePage } from '@/src/pages/OrdersQueuePage';
import { ReportsPage } from '@/src/pages/ReportsPage';
import { SettingsPage } from '@/src/pages/SettingsPage';
import { UnauthorizedPage } from '@/src/pages/UnauthorizedPage';
import { lookupCustomerByPhone, upsertCustomerFromOrder } from '@/src/services/customerService';
import type { Order } from '@/src/types/order';

/** Shell principal autenticado e restrito a contas Google convidadas. */
function AuthenticatedApp() {
  const { user, authReady, isAuthorized, isAdmin, logout } = useAuth();
  const [activeTab, setActiveTab] = useState<AppTab>('novo');
  const [searchFocusSignal, setSearchFocusSignal] = useState(0);
  const [editOrderRequest, setEditOrderRequest] = useState<{ order: Order; seq: number } | null>(null);
  const catalog = useCatalog(isAuthorized ? user?.uid : undefined);
  const invited = useInvitedUsers(user?.uid, isAdmin);
  const storeConfig = useStoreSettings(user?.uid, isAuthorized);
  const printer = usePrintOrder();

  const handleChangeTab = (tab: AppTab) => {
    setActiveTab(tab);
    if (tab === 'novo') setSearchFocusSignal((n) => n + 1);
  };

  if (!authReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FAF9F6]">
        <p className="text-sm font-medium text-[#5C534E]">Verificando acesso...</p>
      </div>
    );
  }

  if (!user) return <LoginPage />;
  if (!isAuthorized) return <UnauthorizedPage email={user.email} onLogout={() => void logout()} />;

  const handleOrderCreated = (order: Order, shouldPrint: boolean) => {
    if (shouldPrint) printer.openAndPrint(order);
  };

  const handleEditOrder = (order: Order) => {
    setEditOrderRequest((prev) => ({ order, seq: (prev?.seq ?? 0) + 1 }));
    setActiveTab('novo');
  };

  const handleClosePrintPreview = () => {
    printer.closePrintPreview();
    if (activeTab === 'novo') setSearchFocusSignal((n) => n + 1);
  };

  return (
    <div className="app-print-shell min-h-screen w-full max-w-full overflow-x-clip bg-[#FAF9F6] text-[#1E1916]">
      <OfflineBanner />
      <AppHeader activeTab={activeTab} isAdmin={isAdmin} onChangeTab={handleChangeTab} onLogout={() => void logout()} />

      <main className="no-print w-full max-w-full min-w-0 pb-24 md:pb-10">
        {activeTab === 'novo' && (
          <NewOrderPage
            ownerId={user.uid}
            products={catalog.products}
            zones={catalog.zones}
            storeSettings={storeConfig.settings}
            focusSignal={searchFocusSignal}
            editOrderRequest={editOrderRequest}
            onConsumeEditRequest={() => setEditOrderRequest(null)}
            onLookupCustomerByPhone={lookupCustomerByPhone}
            onUpsertCustomer={upsertCustomerFromOrder}
            onSaveZone={catalog.saveZone}
            onCreateZoneInline={catalog.createZoneInline}
            onOrderCreated={handleOrderCreated}
          />
        )}
        {activeTab === 'fila' && (
          <OrdersQueuePage
            ownerId={user.uid}
            isAdmin={isAdmin}
            storeSettings={storeConfig.settings}
            onPrintOrder={printer.openPrintPreview}
            onOpenFeesReport={printer.openFeesPreview}
            onEditOrder={handleEditOrder}
          />
        )}
        {activeTab === 'relatorios' && (
          <ReportsPage ownerId={user.uid} products={catalog.products} />
        )}
        {activeTab === 'catalogo' && (
          <CatalogPage
            ownerId={user.uid}
            isAdmin={isAdmin}
            products={catalog.products}
            zones={catalog.zones}
            ingredients={catalog.ingredients}
            error={catalog.error}
            onSaveProduct={catalog.saveProduct}
            onGenerateMissingProductCodes={catalog.generateMissingProductCodes}
            onToggleProductActive={catalog.setProductActive}
            onToggleProductUnavailable={catalog.setProductUnavailable}
            onSaveZone={catalog.saveZone}
            onToggleZoneActive={catalog.setZoneActive}
            onDeleteZone={catalog.deleteZone}
            onSaveIngredient={catalog.saveIngredient}
            onCreateIngredient={catalog.createIngredientInline}
            onToggleIngredientActive={catalog.setIngredientActive}
          />
        )}
        {activeTab === 'configuracoes' && (
          <SettingsPage
            ownerId={user.uid}
            isAdmin={isAdmin}
            currentUserEmail={user.email ?? ''}
            storeSettings={storeConfig.settings}
            settingsLoading={storeConfig.loading}
            settingsError={storeConfig.error}
            onSaveSettings={storeConfig.updateSettings}
            users={invited.users}
            usersLoading={invited.loading}
            usersError={invited.error}
            onInvite={invited.addInvitedUser}
            onToggleActive={invited.setInvitedActive}
            onRemove={invited.deleteInvited}
          />
        )}
      </main>

      <BottomNav activeTab={activeTab} isAdmin={isAdmin} onChangeTab={handleChangeTab} />

      <PrintPreviewModal
        order={printer.orderToPrint}
        products={catalog.products}
        open={printer.previewOpen}
        width={printer.receiptWidth}
        leftMarginMm={printer.receiptLeftMarginMm}
        contentWidthMm={printer.receiptContentWidthMm}
        contentWidthBounds={printer.receiptContentWidthBounds}
        fontSizePx={printer.receiptFontSizePx}
        fontSizeBounds={printer.receiptFontSizeBounds}
        onChangeWidth={printer.setReceiptWidth}
        onChangeLeftMargin={printer.setReceiptLeftMarginMm}
        onChangeContentWidth={printer.setReceiptContentWidthMm}
        onChangeFontSize={printer.setReceiptFontSizePx}
        onPrint={() => { if (printer.orderToPrint) printer.triggerBrowserPrint(printer.orderToPrint); }}
        onClose={handleClosePrintPreview}
      />
      <ReceiptPrintView
        order={printer.orderToPrint}
        products={catalog.products}
        width={printer.receiptWidth}
        leftMarginMm={printer.receiptLeftMarginMm}
        contentWidthMm={printer.receiptContentWidthMm}
        fontSizePx={printer.receiptFontSizePx}
      />
      <DailyFeesModal
        report={printer.feesReportToPrint}
        open={printer.feesPreviewOpen}
        width={printer.receiptWidth}
        leftMarginMm={printer.receiptLeftMarginMm}
        contentWidthMm={printer.receiptContentWidthMm}
        fontSizePx={printer.receiptFontSizePx}
        onChangeWidth={printer.setReceiptWidth}
        onPrint={() => { if (printer.feesReportToPrint) printer.triggerFeesPrint(printer.feesReportToPrint); }}
        onClose={printer.closeFeesPreview}
      />
      <DailyFeesPrintView
        report={printer.feesReportToPrint}
        width={printer.receiptWidth}
        leftMarginMm={printer.receiptLeftMarginMm}
        contentWidthMm={printer.receiptContentWidthMm}
        fontSizePx={printer.receiptFontSizePx}
      />
    </div>
  );
}

/** Raiz da aplicação com ErrorBoundary e AuthProvider. */
export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <AuthenticatedApp />
      </AuthProvider>
    </ErrorBoundary>
  );
}
