import { lazy, Suspense, useState } from 'react';
import { AppHeader, type AppTab } from '@/src/components/AppHeader';
import { AppModalsShell } from '@/src/components/AppModalsShell';
import { BottomNav } from '@/src/components/BottomNav';
import { DesktopSidebar } from '@/src/components/DesktopSidebar';
import { ErrorBoundary } from '@/src/components/ErrorBoundary';
import { OfflineBanner } from '@/src/components/OfflineBanner';
import { AuthProvider, useAuth } from '@/src/context/AuthContext';
import { useCatalog } from '@/src/hooks/useCatalog';
import { useInvitedUsers } from '@/src/hooks/useInvitedUsers';
import { usePackagingRules } from '@/src/hooks/usePackagingRules';
import { usePrintOrder } from '@/src/hooks/usePrintOrder';
import { useStoreSettings } from '@/src/hooks/useStoreSettings';
import { LoginPage } from '@/src/pages/LoginPage';
import { NewOrderPage } from '@/src/pages/NewOrderPage';
import { OrdersQueuePage } from '@/src/pages/OrdersQueuePage';
import { UnauthorizedPage } from '@/src/pages/UnauthorizedPage';
import { getCustomerRecordByPhone, lookupCustomerByPhone, upsertCustomerFromOrder } from '@/src/services/customerService';
import type { Order } from '@/src/types/order';
import { loadSidebarCollapsed, saveSidebarCollapsed, type CatalogSubTab, type ReportTab } from '@/src/utils/navigationConfig';
import { buildTestPrintOrder } from '@/src/utils/testPrintOrder';

const ReportsPage = lazy(() => import('@/src/pages/ReportsPage').then((m) => ({ default: m.ReportsPage })));
const CatalogPage = lazy(() => import('@/src/pages/CatalogPage').then((m) => ({ default: m.CatalogPage })));
const SettingsPage = lazy(() => import('@/src/pages/SettingsPage').then((m) => ({ default: m.SettingsPage })));

/** Shell principal autenticado e restrito a contas Google convidadas. */
function AuthenticatedApp() {
  const { user, authReady, isAuthorized, isAdmin, logout } = useAuth();
  const [activeTab, setActiveTab] = useState<AppTab>('novo');
  const [catalogSubTab, setCatalogSubTab] = useState<CatalogSubTab>('produtos');
  const [reportSubTab, setReportSubTab] = useState<ReportTab>('vendas');
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(loadSidebarCollapsed);
  const [searchFocusSignal, setSearchFocusSignal] = useState(0);
  const [editOrderRequest, setEditOrderRequest] = useState<{ order: Order; seq: number } | null>(null);
  const catalog = useCatalog(isAuthorized ? user?.uid : undefined);
  const packaging = usePackagingRules(isAuthorized ? user?.uid : undefined);
  const invited = useInvitedUsers(user?.uid, isAdmin);
  const storeConfig = useStoreSettings(user?.uid, isAuthorized);
  const printer = usePrintOrder();

  const handleToggleSidebar = () => {
    setSidebarCollapsed((prev) => { saveSidebarCollapsed(!prev); return !prev; });
  };
  const handleChangeTab = (tab: AppTab) => { setActiveTab(tab); if (tab === 'novo') setSearchFocusSignal((n) => n + 1); };

  if (!authReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FAF9F6]">
        <p className="text-sm font-medium text-[#5C534E]">Verificando acesso...</p>
      </div>
    );
  }

  if (!user) return <LoginPage />;
  if (!isAuthorized) return <UnauthorizedPage email={user.email} onLogout={() => void logout()} />;

  const handleOrderCreated = (order: Order, shouldPrint: boolean) => { if (shouldPrint) printer.openAndPrint(order); };
  const handleEditOrder = (order: Order) => { setEditOrderRequest((prev) => ({ order, seq: (prev?.seq ?? 0) + 1 })); setActiveTab('novo'); };
  const handleClosePrintPreview = () => { printer.closePrintPreview(); if (activeTab === 'novo') setSearchFocusSignal((n) => n + 1); };

  return (
    <div className="app-print-shell min-h-screen w-full max-w-full overflow-x-clip bg-[#FAF9F6] text-[#1E1916]">
      <OfflineBanner />
      <AppHeader activeTab={activeTab} isAdmin={isAdmin} onChangeTab={handleChangeTab} onLogout={() => void logout()} />
      <div className="flex w-full max-w-full min-w-0">
        <DesktopSidebar
          activeTab={activeTab} catalogSubTab={catalogSubTab} reportSubTab={reportSubTab}
          isAdmin={isAdmin} collapsed={sidebarCollapsed} onToggleCollapse={handleToggleSidebar}
          onChangeTab={handleChangeTab} onSelectCatalogSubTab={setCatalogSubTab} onSelectReportSubTab={setReportSubTab}
        />
        <main className="no-print min-w-0 flex-1 pb-24 md:pb-10">
          {activeTab === 'novo' && (
            <NewOrderPage
              ownerId={user.uid} products={catalog.products} zones={catalog.zones}
              ingredients={catalog.ingredients} packagingRules={packaging.packagingRules}
              storeSettings={storeConfig.settings} focusSignal={searchFocusSignal}
              editOrderRequest={editOrderRequest} onConsumeEditRequest={() => setEditOrderRequest(null)}
              onLookupCustomerByPhone={lookupCustomerByPhone} onGetCustomerRecordByPhone={getCustomerRecordByPhone}
              onUpsertCustomer={upsertCustomerFromOrder} onSaveZone={catalog.saveZone}
              onCreateZoneInline={catalog.createZoneInline} onOrderCreated={handleOrderCreated}
              onTestPrint={() => printer.openPrintPreview(buildTestPrintOrder(user.uid))}
            />
          )}
          {activeTab === 'fila' && (
            <OrdersQueuePage
              ownerId={user.uid} isAdmin={isAdmin} products={catalog.products} zones={catalog.zones}
              storeSettings={storeConfig.settings} onSaveSettings={storeConfig.updateSettings}
              onOpenShift={storeConfig.openShift} onCloseShift={storeConfig.closeShift}
              onPrintOrder={printer.openPrintPreview} onOpenFeesReport={printer.openFeesPreview} onEditOrder={handleEditOrder}
            />
          )}
          <Suspense fallback={<p className="py-16 text-center text-sm text-[#5C534E]">Carregando tela...</p>}>
            {activeTab === 'relatorios' && (
              <ReportsPage ownerId={user.uid} products={catalog.products} zones={catalog.zones} isAdmin={isAdmin} activeSubTab={reportSubTab} onChangeSubTab={setReportSubTab} />
            )}
            {activeTab === 'catalogo' && (
              <CatalogPage
                ownerId={user.uid} isAdmin={isAdmin} products={catalog.products}
                zones={catalog.zones} ingredients={catalog.ingredients} error={catalog.error}
                activeSubTab={catalogSubTab} onChangeSubTab={setCatalogSubTab}
                onSaveProduct={catalog.saveProduct} onGenerateMissingProductCodes={catalog.generateMissingProductCodes}
                onRecodeProductCodes={catalog.recodeProductCodesByCategory}
                onToggleProductActive={catalog.setProductActive} onToggleProductUnavailable={catalog.setProductUnavailable}
                onSaveZone={catalog.saveZone} onToggleZoneActive={catalog.setZoneActive}
                onDeleteZone={catalog.deleteZone} onSaveIngredient={catalog.saveIngredient}
                onCreateIngredient={catalog.createIngredientInline} onToggleIngredientActive={catalog.setIngredientActive}
              />
            )}
            {activeTab === 'configuracoes' && (
              <SettingsPage
                ownerId={user.uid} isAdmin={isAdmin} currentUserEmail={user.email ?? ''}
                storeSettings={storeConfig.settings} settingsLoading={storeConfig.loading}
                settingsError={storeConfig.error} onSaveSettings={storeConfig.updateSettings}
                users={invited.users} usersLoading={invited.loading} usersError={invited.error}
                onInvite={invited.addInvitedUser} onToggleActive={invited.setInvitedActive}
                onRemove={invited.deleteInvited}
              />
            )}
          </Suspense>
        </main>
      </div>

      <BottomNav activeTab={activeTab} isAdmin={isAdmin} onChangeTab={handleChangeTab} />

      <AppModalsShell
        printer={printer}
        products={catalog.products}
        onClosePrintPreview={handleClosePrintPreview}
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
