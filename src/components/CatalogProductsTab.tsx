import { useMemo, useState } from 'react';
import { Plus, Search } from 'lucide-react';
import { useListPagination } from '@/src/hooks/useListPagination';
import type { Product, ProductCategory } from '@/src/types/catalog';
import { PRODUCT_CATEGORY_LABELS, PRODUCT_CATEGORY_ORDER } from '@/src/utils/orderFormat';
import { filterAndSortProductsByQuery } from '@/src/utils/productCode';
import { CatalogProductListItem } from './CatalogProductListItem';
import { ListPaginationFooter } from './ListPaginationFooter';
import { RecodeProductCodesModal } from './RecodeProductCodesModal';

type CategoryFilter = 'todas' | ProductCategory;

interface CatalogProductsTabProps {
  products: Product[];
  onCreate: () => void;
  onEdit: (product: Product) => void;
  onGenerateMissingCodes?: () => void;
  onRecodeByCategory?: () => Promise<{ count: number; error?: string }>;
  onToggleActive: (id: string, active: boolean) => void;
  onToggleUnavailable: (id: string, unavailable: boolean) => void;
}

/** Lista de produtos do cardápio com filtro por categoria, busca por código/nome, recadastro em lote e ações rápidas. */
export function CatalogProductsTab({ products, onCreate, onEdit, onGenerateMissingCodes, onRecodeByCategory, onToggleActive, onToggleUnavailable }: CatalogProductsTabProps) {
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<CategoryFilter>('todas');
  const [recodeOpen, setRecodeOpen] = useState(false);
  const [recoding, setRecoding] = useState(false);
  const [recodeNotice, setRecodeNotice] = useState<string | null>(null);

  const productsById = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);
  const categoryCounts = useMemo(() => {
    const counts = new Map<ProductCategory, number>();
    for (const product of products) counts.set(product.category, (counts.get(product.category) ?? 0) + 1);
    return counts;
  }, [products]);
  const filteredProducts = useMemo(() => {
    const byCategory = selectedCategory === 'todas'
      ? products
      : products.filter((p) => p.category === selectedCategory);
    return filterAndSortProductsByQuery(byCategory, search);
  }, [products, selectedCategory, search]);
  const pagination = useListPagination(filteredProducts, `${selectedCategory}:${search}`);
  const hasMissingCode = products.some((p) => !p.code?.trim());

  const filterOptions: Array<{ id: CategoryFilter; label: string }> = [
    { id: 'todas', label: `Todas (${products.length})` },
    ...PRODUCT_CATEGORY_ORDER.map((category) => ({
      id: category,
      label: `${PRODUCT_CATEGORY_LABELS[category]} (${categoryCounts.get(category) ?? 0})`,
    })),
  ];

  const handleConfirmRecode = async () => {
    if (!onRecodeByCategory) return;
    setRecoding(true);
    const result = await onRecodeByCategory();
    setRecoding(false);
    setRecodeOpen(false);
    if (!result.error) {
      setRecodeNotice(result.count === 0 ? 'Todos os produtos já estão com os códigos da categoria.' : `${result.count} ${result.count === 1 ? 'produto atualizado' : 'produtos atualizados'} com os códigos por categoria.`);
    }
  };

  return (
    <div className="w-full max-w-full min-w-0 overflow-hidden rounded-2xl border border-[#E6E2DC] bg-white p-3.5 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <h2 className="text-base font-bold text-[#1E1916]">Itens do cardápio</h2>
        <div className="flex flex-wrap items-center gap-2">
          {onRecodeByCategory && products.length > 0 && (
            <button type="button" onClick={() => { setRecodeNotice(null); setRecodeOpen(true); }} className="inline-flex min-h-[40px] items-center rounded-xl border border-[#E6E2DC] bg-[#FAF9F6] px-3 text-xs font-semibold text-[#1E1916] hover:bg-[#F0EEE8]">Recadastrar códigos</button>
          )}
          {onGenerateMissingCodes && hasMissingCode && (
            <button type="button" onClick={onGenerateMissingCodes} className="inline-flex min-h-[40px] items-center rounded-xl border border-[#E6E2DC] bg-[#FAF9F6] px-3 text-xs font-semibold text-[#1E1916] hover:bg-[#F0EEE8]">Gerar códigos</button>
          )}
          <button type="button" onClick={onCreate} className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#B73116] px-3.5 text-xs font-semibold text-white hover:bg-[#962610]"><Plus className="h-4 w-4" />Novo produto</button>
        </div>
      </div>

      {recodeNotice && <p role="status" className="mt-3 rounded-xl bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-800">{recodeNotice}</p>}

      {products.length > 0 && (
        <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#78716C]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar produto por código ou nome..."
              aria-label="Buscar produto cadastrado por código ou nome"
              className="min-h-[42px] w-full rounded-xl border border-[#E6E2DC] bg-[#FAF9F6] pr-3 pl-9 text-sm text-[#1E1916] placeholder:text-[#78716C] focus:border-[#B73116] focus:bg-white focus:outline-none"
            />
          </div>
          <div className="sm:w-56 sm:shrink-0">
            <label htmlFor="product-category-filter" className="sr-only">Filtrar produtos por categoria</label>
            <select
              id="product-category-filter"
              aria-label="Filtrar produtos por categoria"
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value as CategoryFilter)}
              className="min-h-[42px] w-full rounded-xl border border-[#E6E2DC] bg-[#FAF9F6] px-3 text-sm font-medium text-[#1E1916] focus:border-[#B73116] focus:bg-white focus:outline-none"
            >
              {filterOptions.map((option) => (
                <option key={option.id} value={option.id}>{option.label}</option>
              ))}
            </select>
          </div>
        </div>
      )}

      {products.length === 0 ? (
        <p className="py-10 text-center text-sm text-[#5C534E]">
          Nenhum produto cadastrado ainda. Clique em Novo produto para começar.
        </p>
      ) : filteredProducts.length === 0 ? (
        <p className="py-10 text-center text-sm text-[#5C534E]">
          Nenhum produto encontrado para o filtro selecionado.
        </p>
      ) : (
        <>
          <ul className="mt-4 divide-y divide-[#F0EEE8]">
            {pagination.visibleItems.map((product) => (
              <CatalogProductListItem key={product.id} product={product} productsById={productsById} onEdit={onEdit} onToggleActive={onToggleActive} onToggleUnavailable={onToggleUnavailable} />
            ))}
          </ul>
          <ListPaginationFooter
            shownCount={pagination.shownCount} totalCount={pagination.totalCount} remainingCount={pagination.remainingCount}
            pageSize={pagination.pageSize} onLoadMore={pagination.loadMore} onShowAll={pagination.showAll}
          />
        </>
      )}
      <RecodeProductCodesModal open={recodeOpen} products={products} running={recoding} onConfirm={() => void handleConfirmRecode()} onClose={() => setRecodeOpen(false)} />
    </div>
  );
}
