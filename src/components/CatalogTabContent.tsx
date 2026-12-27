import { CatalogCustomersTab } from '@/src/components/CatalogCustomersTab';
import { CatalogExpensesTab } from '@/src/components/CatalogExpensesTab';
import { CatalogIngredientsTab } from '@/src/components/CatalogIngredientsTab';
import { CatalogProductsTab } from '@/src/components/CatalogProductsTab';
import { CatalogPurchaseNotesTab } from '@/src/components/CatalogPurchaseNotesTab';
import { CatalogUnitsSection } from '@/src/components/CatalogUnitsSection';
import { CatalogZonesTab } from '@/src/components/CatalogZonesTab';
import type { DeliveryZone, Ingredient, MeasurementUnit, Product, PurchaseNote, UnitConversion } from '@/src/types/catalog';
import type { CustomerRecord } from '@/src/types/customer';
import type { ExpenseType } from '@/src/types/expense';

export type CatalogSubTab = 'produtos' | 'ingredientes' | 'unidades' | 'notas' | 'taxas' | 'clientes' | 'gastos';

interface CatalogTabContentProps {
  subTab: CatalogSubTab;
  isAdmin: boolean;
  products: Product[];
  ingredients: Ingredient[];
  zones: DeliveryZone[];
  customers: CustomerRecord[];
  customersLoading: boolean;
  expenseTypes: ExpenseType[];
  expensesLoading: boolean;
  units: MeasurementUnit[];
  conversions: UnitConversion[];
  unitsSeeding: boolean;
  unitsError: string | null;
  purchaseNotes: PurchaseNote[];
  loadingNotes: boolean;
  notesError: string | null;
  onCreateProduct: () => void;
  onEditProduct: (product: Product) => void;
  onGenerateMissingCodes?: () => void;
  onRecodeByCategory?: () => Promise<{ count: number; error?: string }>;
  onToggleProductActive: (id: string, active: boolean) => void;
  onToggleProductUnavailable: (id: string, unavailable: boolean) => void;
  onCreateIngredient: () => void;
  onEditIngredient: (ing: Ingredient) => void;
  onToggleIngredientActive: (id: string, active: boolean) => void;
  onViewHistory: (ing: Ingredient) => void;
  onOpenPurchaseNote: () => void;
  onSaveUnit: Parameters<typeof CatalogUnitsSection>[0]['onSaveUnit'];
  onToggleUnitActive: (id: string, active: boolean) => void;
  onDeleteUnit: (id: string) => void;
  onSaveConversion: Parameters<typeof CatalogUnitsSection>[0]['onSaveConversion'];
  onToggleConversionActive: (id: string, active: boolean) => void;
  onDeleteConversion: (id: string) => void;
  onSeedUnits: () => void;
  onSaveNote: Parameters<typeof CatalogPurchaseNotesTab>[0]['onSaveNote'];
  onCreateZone: () => void;
  onEditZone: (zone: DeliveryZone) => void;
  onToggleZoneActive: (id: string, active: boolean) => void;
  onDeleteZone?: (id: string) => void;
  onCreateCustomer: () => void;
  onEditCustomer: (customer: CustomerRecord) => void;
  onDeleteCustomer: (phoneKey: string) => void;
  onCreateExpense: () => void;
  onEditExpense: (expense: ExpenseType) => void;
  onToggleExpenseActive: (id: string, active: boolean) => void;
  onDeleteExpense: (id: string) => void;
}

/** Renderiza o conteúdo da aba selecionada dentro de Cadastros. */
export function CatalogTabContent(p: CatalogTabContentProps) {
  if (p.subTab === 'produtos') {
    return (
      <CatalogProductsTab
        products={p.products} onCreate={p.onCreateProduct} onEdit={p.onEditProduct}
        onGenerateMissingCodes={p.onGenerateMissingCodes} onRecodeByCategory={p.onRecodeByCategory}
        onToggleActive={p.onToggleProductActive} onToggleUnavailable={p.onToggleProductUnavailable}
      />
    );
  }
  if (p.subTab === 'ingredientes') {
    return (
      <CatalogIngredientsTab
        ingredients={p.ingredients} measurementUnits={p.units} onCreate={p.onCreateIngredient}
        onEdit={p.onEditIngredient} onToggleActive={p.onToggleIngredientActive}
        onViewHistory={p.onViewHistory} onOpenPurchaseNote={p.onOpenPurchaseNote}
      />
    );
  }
  if (p.subTab === 'unidades') {
    return (
      <CatalogUnitsSection
        units={p.units} conversions={p.conversions} isAdmin={p.isAdmin} seeding={p.unitsSeeding}
        error={p.unitsError} onSaveUnit={p.onSaveUnit} onToggleUnitActive={p.onToggleUnitActive}
        onDeleteUnit={p.onDeleteUnit} onSaveConversion={p.onSaveConversion}
        onToggleConversionActive={p.onToggleConversionActive} onDeleteConversion={p.onDeleteConversion}
        onSeedDefaults={p.onSeedUnits}
      />
    );
  }
  if (p.subTab === 'notas') {
    return (
      <CatalogPurchaseNotesTab
        ingredients={p.ingredients} measurementUnits={p.units} notes={p.purchaseNotes}
        loadingNotes={p.loadingNotes} notesError={p.notesError} onSaveNote={p.onSaveNote}
      />
    );
  }
  if (p.subTab === 'taxas') {
    return (
      <CatalogZonesTab
        zones={p.zones} isAdmin={p.isAdmin} onCreate={p.onCreateZone} onEdit={p.onEditZone}
        onToggleActive={p.onToggleZoneActive} onDelete={p.onDeleteZone}
      />
    );
  }
  if (p.subTab === 'clientes') {
    return (
      <CatalogCustomersTab
        customers={p.customers} loading={p.customersLoading} isAdmin={p.isAdmin}
        onCreate={p.onCreateCustomer} onEdit={p.onEditCustomer} onDelete={p.onDeleteCustomer}
      />
    );
  }
  if (p.subTab === 'gastos' && p.isAdmin) {
    return (
      <CatalogExpensesTab
        expenseTypes={p.expenseTypes} loading={p.expensesLoading}
        onCreate={p.onCreateExpense} onEdit={p.onEditExpense}
        onToggleActive={p.onToggleExpenseActive} onDelete={p.onDeleteExpense}
      />
    );
  }
  return null;
}
