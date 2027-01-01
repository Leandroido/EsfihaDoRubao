import { CustomerFormModal } from '@/src/components/CustomerFormModal';
import { DeliveryZoneFormModal } from '@/src/components/DeliveryZoneFormModal';
import { IngredientFormModal } from '@/src/components/IngredientFormModal';
import { IngredientPriceHistoryModal } from '@/src/components/IngredientPriceHistoryModal';
import { PackagingRuleFormModal } from '@/src/components/PackagingRuleFormModal';
import { ProductFormModal } from '@/src/components/ProductFormModal';
import { StaffMemberFormModal } from '@/src/components/StaffMemberFormModal';
import type { DeliveryZone, DeliveryZoneInput, Ingredient, IngredientInput, IngredientPriceHistoryEntry, MeasurementUnit, Product, ProductInput } from '@/src/types/catalog';
import type { CustomerFormInput, CustomerRecord } from '@/src/types/customer';
import type { PackagingRule, PackagingRuleInput } from '@/src/types/packaging';
import type { StaffMember, StaffMemberInput } from '@/src/types/staff';

interface CatalogModalsContainerProps {
  productModalOpen: boolean;
  editingProduct: Product | null;
  products: Product[];
  ingredients: Ingredient[];
  measurementUnits: MeasurementUnit[];
  onSaveProduct: (input: ProductInput, editingId?: string) => Promise<string | null>;
  onCreateIngredient: (input: IngredientInput) => Promise<{ id?: string; error?: string }>;
  onCloseProduct: () => void;
  ingredientModalOpen: boolean;
  editingIngredient: Ingredient | null;
  onSaveIngredient: (input: IngredientInput, editingId?: string) => Promise<string | null>;
  onCloseIngredient: () => void;
  zoneModalOpen: boolean;
  editingZone: DeliveryZone | null;
  onSaveZone: (input: DeliveryZoneInput, editingId?: string) => Promise<string | null>;
  onCloseZone: () => void;
  customerModalOpen: boolean;
  editingCustomer: CustomerRecord | null;
  onSaveCustomer: (input: CustomerFormInput, editingPhoneKey?: string) => Promise<string | null>;
  onCloseCustomer: () => void;
  historyIngredient: Ingredient | null;
  historyEntries: IngredientPriceHistoryEntry[];
  loadingHistory: boolean;
  historyError: string | null;
  onCloseHistory: () => void;
  staffModalOpen?: boolean;
  editingStaff?: StaffMember | null;
  onSaveStaff?: (input: StaffMemberInput, editingId?: string) => Promise<string | null>;
  onCloseStaff?: () => void;
  packagingModalOpen?: boolean;
  editingPackaging?: PackagingRule | null;
  onSavePackaging?: (input: PackagingRuleInput, editingId?: string) => Promise<string | null>;
  onClosePackaging?: () => void;
}

/** Container agrupador dos modais de formulário e histórico de preços da área de Cadastros. */
export function CatalogModalsContainer(props: CatalogModalsContainerProps) {
  return (
    <>
      <ProductFormModal
        key={props.editingProduct?.id ?? (props.productModalOpen ? 'new-prod' : 'closed-prod')}
        open={props.productModalOpen} editingProduct={props.editingProduct}
        products={props.products} ingredients={props.ingredients} measurementUnits={props.measurementUnits}
        onSave={props.onSaveProduct} onCreateIngredient={props.onCreateIngredient} onClose={props.onCloseProduct}
      />
      <IngredientFormModal
        key={props.editingIngredient?.id ?? (props.ingredientModalOpen ? 'new-ing' : 'closed-ing')}
        open={props.ingredientModalOpen} editingIngredient={props.editingIngredient}
        ingredients={props.ingredients} measurementUnits={props.measurementUnits}
        onSave={props.onSaveIngredient} onClose={props.onCloseIngredient}
      />
      <DeliveryZoneFormModal
        key={props.editingZone?.id ?? (props.zoneModalOpen ? 'new-zone' : 'closed-zone')}
        open={props.zoneModalOpen} editingZone={props.editingZone}
        onSave={props.onSaveZone} onClose={props.onCloseZone}
      />
      <CustomerFormModal
        key={props.editingCustomer?.phoneKey ?? (props.customerModalOpen ? 'new-customer' : 'closed-customer')}
        open={props.customerModalOpen} editingCustomer={props.editingCustomer}
        onSave={props.onSaveCustomer} onClose={props.onCloseCustomer}
      />
      <IngredientPriceHistoryModal
        ingredient={props.historyIngredient} entries={props.historyEntries}
        loading={props.loadingHistory} error={props.historyError} onClose={props.onCloseHistory}
      />
      {props.onSaveStaff && props.onCloseStaff && (
        <StaffMemberFormModal
          key={props.editingStaff?.id ?? (props.staffModalOpen ? 'new-staff' : 'closed-staff')}
          open={Boolean(props.staffModalOpen)} editingMember={props.editingStaff ?? null}
          onSave={props.onSaveStaff} onClose={props.onCloseStaff}
        />
      )}
      {props.onSavePackaging && props.onClosePackaging && (
        <PackagingRuleFormModal
          key={props.editingPackaging?.id ?? (props.packagingModalOpen ? 'new-pkg' : 'closed-pkg')}
          open={Boolean(props.packagingModalOpen)} editingRule={props.editingPackaging ?? null}
          ingredients={props.ingredients} onSave={props.onSavePackaging} onClose={props.onClosePackaging}
        />
      )}
    </>
  );
}
