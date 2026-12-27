import { useState } from 'react';
import { CatalogIngredientsTab } from '@/src/components/CatalogIngredientsTab';
import { CatalogProductsTab } from '@/src/components/CatalogProductsTab';
import { CatalogPurchaseNotesTab } from '@/src/components/CatalogPurchaseNotesTab';
import { CatalogZonesTab } from '@/src/components/CatalogZonesTab';
import { CatalogUnitsSection } from '@/src/components/CatalogUnitsSection';
import { DeliveryZoneFormModal } from '@/src/components/DeliveryZoneFormModal';
import { IngredientFormModal } from '@/src/components/IngredientFormModal';
import { IngredientPriceHistoryModal } from '@/src/components/IngredientPriceHistoryModal';
import { ProductFormModal } from '@/src/components/ProductFormModal';
import { useMeasurementUnits } from '@/src/hooks/useMeasurementUnits';
import { usePurchaseNotes } from '@/src/hooks/usePurchaseNotes';
import type { DeliveryZone, DeliveryZoneInput, Ingredient, IngredientInput, Product, ProductInput } from '@/src/types/catalog';

interface CatalogPageProps {
  ownerId?: string;
  isAdmin?: boolean;
  products: Product[];
  zones: DeliveryZone[];
  ingredients: Ingredient[];
  error: string | null;
  onSaveProduct: (input: ProductInput, editingId?: string) => Promise<string | null>;
  onGenerateMissingProductCodes?: () => Promise<void>;
  onToggleProductActive: (id: string, active: boolean) => Promise<void>;
  onToggleProductUnavailable: (id: string, unavailable: boolean) => Promise<void>;
  onSaveZone: (input: DeliveryZoneInput, editingId?: string) => Promise<string | null>;
  onToggleZoneActive: (id: string, active: boolean) => Promise<void>;
  onDeleteZone?: (id: string) => Promise<void>;
  onSaveIngredient: (input: IngredientInput, editingId?: string) => Promise<string | null>;
  onCreateIngredient: (input: IngredientInput) => Promise<{ id?: string; error?: string }>;
  onToggleIngredientActive: (id: string, active: boolean) => Promise<void>;
}

type CatalogSubTab = 'produtos' | 'ingredientes' | 'unidades' | 'notas' | 'taxas';

/** Página de gestão do cardápio de produtos, ingredientes, unidades, notas de compra e taxas de entrega. */
export function CatalogPage(props: CatalogPageProps) {
  const [subTab, setSubTab] = useState<CatalogSubTab>('produtos');
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [zoneModalOpen, setZoneModalOpen] = useState(false);
  const [editingZone, setEditingZone] = useState<DeliveryZone | null>(null);
  const [ingredientModalOpen, setIngredientModalOpen] = useState(false);
  const [editingIngredient, setEditingIngredient] = useState<Ingredient | null>(null);
  const [historyIngredient, setHistoryIngredient] = useState<Ingredient | null>(null);
  const purchase = usePurchaseNotes(props.ownerId, props.ingredients);
  const unitStore = useMeasurementUnits(props.ownerId);

  const tabs: Array<{ id: CatalogSubTab; label: string }> = [
    { id: 'produtos', label: `Produtos (${props.products.length})` },
    { id: 'ingredientes', label: `Ingredientes (${props.ingredients.length})` },
    { id: 'unidades', label: `Unidades (${unitStore.units.length})` },
    { id: 'notas', label: `Notas (${purchase.purchaseNotes.length})` },
    { id: 'taxas', label: `Taxas (${props.zones.length})` },
  ];

  const handleOpenHistory = (ingredient: Ingredient) => {
    setHistoryIngredient(ingredient);
    void purchase.loadPriceHistory(ingredient.id);
  };

  return (
    <div className="mx-auto w-full max-w-5xl min-w-0 px-3 py-4 sm:px-6 sm:py-5">
      <div className="mb-3">
        <h1 className="text-xl font-bold tracking-tight text-[#1E1916] sm:text-2xl">Cadastros</h1>
      </div>

      <div className="mb-4 flex max-w-full gap-1 overflow-x-auto rounded-xl bg-[#EAE8E1] p-1">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setSubTab(tab.id)}
            className={`min-h-[38px] shrink-0 whitespace-nowrap rounded-lg px-3.5 text-xs font-semibold transition-colors ${
              subTab === tab.id ? 'bg-white text-[#1E1916] shadow-sm' : 'text-[#5C534E] hover:text-[#1E1916]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {props.error && <p role="alert" className="mb-4 rounded-xl bg-[#FDF2EE] px-4 py-3 text-sm font-medium text-[#962610]">{props.error}</p>}

      {subTab === 'produtos' && (
        <CatalogProductsTab
          products={props.products}
          onCreate={() => { setEditingProduct(null); setProductModalOpen(true); }}
          onEdit={(product) => { setEditingProduct(product); setProductModalOpen(true); }}
          onGenerateMissingCodes={props.onGenerateMissingProductCodes ? () => void props.onGenerateMissingProductCodes?.() : undefined}
          onToggleActive={(id, active) => void props.onToggleProductActive(id, active)}
          onToggleUnavailable={(id, unavailable) => void props.onToggleProductUnavailable(id, unavailable)}
        />
      )}

      {subTab === 'ingredientes' && (
        <CatalogIngredientsTab
          ingredients={props.ingredients}
          measurementUnits={unitStore.units}
          onCreate={() => { setEditingIngredient(null); setIngredientModalOpen(true); }}
          onEdit={(ing) => { setEditingIngredient(ing); setIngredientModalOpen(true); }}
          onToggleActive={(id, active) => void props.onToggleIngredientActive(id, active)}
          onViewHistory={handleOpenHistory}
          onOpenPurchaseNote={() => setSubTab('notas')}
        />
      )}

      {subTab === 'unidades' && (
        <CatalogUnitsSection
          units={unitStore.units}
          conversions={unitStore.conversions}
          isAdmin={Boolean(props.isAdmin)}
          seeding={unitStore.seeding}
          error={unitStore.error}
          onSaveUnit={unitStore.saveUnit}
          onToggleUnitActive={(id, active) => void unitStore.setUnitActive(id, active)}
          onDeleteUnit={(id) => void unitStore.removeUnit(id)}
          onSaveConversion={unitStore.saveConversion}
          onToggleConversionActive={(id, active) => void unitStore.setConversionActive(id, active)}
          onDeleteConversion={(id) => void unitStore.removeConversion(id)}
          onSeedDefaults={() => void unitStore.seedDefaults()}
        />
      )}

      {subTab === 'notas' && (
        <CatalogPurchaseNotesTab
          ingredients={props.ingredients}
          measurementUnits={unitStore.units}
          notes={purchase.purchaseNotes}
          loadingNotes={purchase.loadingNotes}
          notesError={purchase.notesError}
          onSaveNote={purchase.savePurchaseNote}
        />
      )}

      {subTab === 'taxas' && (
        <CatalogZonesTab
          zones={props.zones}
          isAdmin={Boolean(props.isAdmin)}
          onCreate={() => { setEditingZone(null); setZoneModalOpen(true); }}
          onEdit={(zone) => { setEditingZone(zone); setZoneModalOpen(true); }}
          onToggleActive={(id, active) => void props.onToggleZoneActive(id, active)}
          onDelete={props.onDeleteZone ? (id) => void props.onDeleteZone?.(id) : undefined}
        />
      )}

      <ProductFormModal key={editingProduct?.id ?? (productModalOpen ? 'new-prod' : 'closed-prod')} open={productModalOpen} editingProduct={editingProduct} products={props.products} ingredients={props.ingredients} measurementUnits={unitStore.units} onSave={props.onSaveProduct} onCreateIngredient={props.onCreateIngredient} onClose={() => setProductModalOpen(false)} />
      <IngredientFormModal key={editingIngredient?.id ?? (ingredientModalOpen ? 'new-ing' : 'closed-ing')} open={ingredientModalOpen} editingIngredient={editingIngredient} ingredients={props.ingredients} measurementUnits={unitStore.units} onSave={props.onSaveIngredient} onClose={() => setIngredientModalOpen(false)} />
      <DeliveryZoneFormModal key={editingZone?.id ?? (zoneModalOpen ? 'new-zone' : 'closed-zone')} open={zoneModalOpen} editingZone={editingZone} onSave={props.onSaveZone} onClose={() => setZoneModalOpen(false)} />
      <IngredientPriceHistoryModal ingredient={historyIngredient} entries={purchase.historyEntries} loading={purchase.loadingHistory} error={purchase.historyError} onClose={() => setHistoryIngredient(null)} />
    </div>
  );
}
