import { useState } from 'react';
import { CatalogModalsContainer } from '@/src/components/CatalogModalsContainer';
import { CatalogTabContent, type CatalogSubTab } from '@/src/components/CatalogTabContent';
import { useCustomers } from '@/src/hooks/useCustomers';
import { useMeasurementUnits } from '@/src/hooks/useMeasurementUnits';
import { usePackagingRules } from '@/src/hooks/usePackagingRules';
import { usePurchaseNotes } from '@/src/hooks/usePurchaseNotes';
import { useStaffMembers } from '@/src/hooks/useStaffMembers';
import type { CatalogPageProps, DeliveryZone, Ingredient, Product } from '@/src/types/catalog';
import type { CustomerRecord } from '@/src/types/customer';
import type { PackagingRule } from '@/src/types/packaging';
import type { StaffMember } from '@/src/types/staff';

export type { CatalogPageProps };

/** Página de gestão do cardápio, ingredientes, unidades, notas, taxas, clientes e equipe (admin). */
export function CatalogPage(props: CatalogPageProps) {
  const isAdmin = Boolean(props.isAdmin);
  const [localSubTab, setLocalSubTab] = useState<CatalogSubTab>('produtos');
  const subTab = props.activeSubTab ?? localSubTab;
  const setSubTab = (next: CatalogSubTab) => { setLocalSubTab(next); props.onChangeSubTab?.(next); };
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [zoneModalOpen, setZoneModalOpen] = useState(false);
  const [editingZone, setEditingZone] = useState<DeliveryZone | null>(null);
  const [ingredientModalOpen, setIngredientModalOpen] = useState(false);
  const [editingIngredient, setEditingIngredient] = useState<Ingredient | null>(null);
  const [historyIngredient, setHistoryIngredient] = useState<Ingredient | null>(null);
  const [customerModalOpen, setCustomerModalOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<CustomerRecord | null>(null);
  const [staffModalOpen, setStaffModalOpen] = useState(false);
  const [editingStaff, setEditingStaff] = useState<StaffMember | null>(null);
  const [packagingModalOpen, setPackagingModalOpen] = useState(false);
  const [editingPackaging, setEditingPackaging] = useState<PackagingRule | null>(null);
  const purchase = usePurchaseNotes(props.ownerId, props.ingredients);
  const unitStore = useMeasurementUnits(props.ownerId);
  const customerStore = useCustomers(props.ownerId);
  const staffStore = useStaffMembers(props.ownerId, isAdmin);
  const packagingStore = usePackagingRules(props.ownerId);

  const tabs: Array<{ id: CatalogSubTab; label: string }> = [
    { id: 'produtos', label: `Produtos (${props.products.length})` },
    { id: 'ingredientes', label: `Ingredientes (${props.ingredients.length})` },
    { id: 'embalagens', label: `Embalagens (${packagingStore.packagingRules.length})` },
    { id: 'unidades', label: `Unidades (${unitStore.units.length})` },
    { id: 'notas', label: `Notas (${purchase.purchaseNotes.length})` },
    { id: 'taxas', label: `Taxas (${props.zones.length})` },
    { id: 'clientes', label: `Clientes (${customerStore.customers.length})` },
    ...(isAdmin ? [{ id: 'equipe' as const, label: `Equipe (${staffStore.staffMembers.length})` }] : []),
  ];

  const activeError = subTab === 'embalagens' && packagingStore.error
    ? packagingStore.error
    : subTab === 'clientes' && customerStore.error
      ? customerStore.error
      : subTab === 'equipe' && staffStore.error
        ? staffStore.error
        : props.error;

  const handleOpenHistory = (ingredient: Ingredient) => {
    setHistoryIngredient(ingredient);
    void purchase.loadPriceHistory(ingredient.id);
  };

  return (
    <div className="mx-auto w-full max-w-6xl min-w-0 px-3 py-4 sm:px-6 sm:py-5">
      <div className="mb-3">
        <h1 className="text-xl font-bold tracking-tight text-[#1E1916] sm:text-2xl">Cadastros</h1>
      </div>

      <div className="mb-4 flex max-w-full gap-1 overflow-x-auto rounded-xl bg-[#EAE8E1] p-1 md:hidden">
        {tabs.map((tab) => (
          <button
            key={tab.id} type="button" onClick={() => setSubTab(tab.id)}
            className={`min-h-[38px] shrink-0 whitespace-nowrap rounded-lg px-3.5 text-xs font-semibold transition-colors ${
              subTab === tab.id ? 'bg-white text-[#1E1916] shadow-sm' : 'text-[#5C534E] hover:text-[#1E1916]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeError && (
        <p role="alert" className="mb-4 rounded-xl bg-[#FDF2EE] px-4 py-3 text-sm font-medium text-[#962610]">{activeError}</p>
      )}

      <CatalogTabContent
        subTab={subTab} isAdmin={isAdmin} products={props.products} ingredients={props.ingredients}
        zones={props.zones} customers={customerStore.customers} customersLoading={customerStore.loading}
        staffMembers={staffStore.staffMembers} staffLoading={staffStore.loading}
        units={unitStore.units} conversions={unitStore.conversions} unitsSeeding={unitStore.seeding}
        unitsError={unitStore.error} purchaseNotes={purchase.purchaseNotes}
        loadingNotes={purchase.loadingNotes} notesError={purchase.notesError}
        onCreateProduct={() => { setEditingProduct(null); setProductModalOpen(true); }}
        onEditProduct={(product) => { setEditingProduct(product); setProductModalOpen(true); }}
        onGenerateMissingCodes={props.onGenerateMissingProductCodes ? () => void props.onGenerateMissingProductCodes?.() : undefined}
        onRecodeByCategory={props.onRecodeProductCodes}
        onToggleProductActive={(id, active) => void props.onToggleProductActive(id, active)}
        onToggleProductUnavailable={(id, unavailable) => void props.onToggleProductUnavailable(id, unavailable)}
        onCreateIngredient={() => { setEditingIngredient(null); setIngredientModalOpen(true); }}
        onEditIngredient={(ing) => { setEditingIngredient(ing); setIngredientModalOpen(true); }}
        onToggleIngredientActive={(id, active) => void props.onToggleIngredientActive(id, active)}
        onViewHistory={handleOpenHistory} onOpenPurchaseNote={() => setSubTab('notas')}
        onSaveUnit={unitStore.saveUnit} onToggleUnitActive={(id, active) => void unitStore.setUnitActive(id, active)}
        onDeleteUnit={(id) => void unitStore.removeUnit(id)} onSaveConversion={unitStore.saveConversion}
        onToggleConversionActive={(id, active) => void unitStore.setConversionActive(id, active)}
        onDeleteConversion={(id) => void unitStore.removeConversion(id)}
        onSeedUnits={() => void unitStore.seedDefaults()} onSaveNote={purchase.savePurchaseNote}
        onCreateZone={() => { setEditingZone(null); setZoneModalOpen(true); }}
        onEditZone={(zone) => { setEditingZone(zone); setZoneModalOpen(true); }}
        onToggleZoneActive={(id, active) => void props.onToggleZoneActive(id, active)}
        onDeleteZone={props.onDeleteZone ? (id) => void props.onDeleteZone?.(id) : undefined}
        onCreateCustomer={() => { setEditingCustomer(null); setCustomerModalOpen(true); }}
        onEditCustomer={(customer) => { setEditingCustomer(customer); setCustomerModalOpen(true); }}
        onDeleteCustomer={(phoneKey) => void customerStore.removeCustomer(phoneKey)}
        onCreateStaff={() => { setEditingStaff(null); setStaffModalOpen(true); }}
        onEditStaff={(member) => { setEditingStaff(member); setStaffModalOpen(true); }}
        onToggleStaffActive={(id, active) => void staffStore.setStaffMemberActive(id, active)}
        onDeleteStaff={(id) => void staffStore.removeStaffMember(id)}
        packagingRules={packagingStore.packagingRules} packagingLoading={packagingStore.loading}
        packagingSeeding={packagingStore.seeding}
        onCreatePackaging={() => { setEditingPackaging(null); setPackagingModalOpen(true); }}
        onEditPackaging={(rule) => { setEditingPackaging(rule); setPackagingModalOpen(true); }}
        onTogglePackagingActive={(id, active) => void packagingStore.setPackagingRuleActive(id, active)}
        onDeletePackaging={(id) => void packagingStore.removePackagingRule(id)}
        onSeedPackaging={() => void packagingStore.seedDefaultRules()}
      />

      <CatalogModalsContainer
        productModalOpen={productModalOpen} editingProduct={editingProduct} products={props.products}
        ingredients={props.ingredients} measurementUnits={unitStore.units} onSaveProduct={props.onSaveProduct}
        onCreateIngredient={props.onCreateIngredient} onCloseProduct={() => setProductModalOpen(false)}
        ingredientModalOpen={ingredientModalOpen} editingIngredient={editingIngredient} onSaveIngredient={props.onSaveIngredient}
        onCloseIngredient={() => setIngredientModalOpen(false)} zoneModalOpen={zoneModalOpen} editingZone={editingZone}
        onSaveZone={props.onSaveZone} onCloseZone={() => setZoneModalOpen(false)} customerModalOpen={customerModalOpen}
        editingCustomer={editingCustomer} onSaveCustomer={customerStore.saveCustomer} onCloseCustomer={() => setCustomerModalOpen(false)}
        historyIngredient={historyIngredient} historyEntries={purchase.historyEntries} loadingHistory={purchase.loadingHistory}
        historyError={purchase.historyError} onCloseHistory={() => setHistoryIngredient(null)}
        staffModalOpen={isAdmin ? staffModalOpen : false} editingStaff={editingStaff}
        onSaveStaff={isAdmin ? staffStore.saveStaffMember : undefined}
        onCloseStaff={isAdmin ? () => setStaffModalOpen(false) : undefined}
        packagingModalOpen={packagingModalOpen} editingPackaging={editingPackaging}
        onSavePackaging={packagingStore.savePackagingRule} onClosePackaging={() => setPackagingModalOpen(false)}
      />
    </div>
  );
}
