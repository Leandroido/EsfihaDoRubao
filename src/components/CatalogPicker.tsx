import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type RefObject } from 'react';
import { Search } from 'lucide-react';
import { useListPagination } from '@/src/hooks/useListPagination';
import type { Product, ProductCategory } from '@/src/types/catalog';
import type { OrderItem } from '@/src/types/order';
import { PRODUCT_CATEGORY_LABELS } from '@/src/utils/orderFormat';
import { filterAndSortProductsByQuery } from '@/src/utils/productCode';
import { CatalogPickerItem } from './CatalogPickerItem';
import { ListPaginationFooter } from './ListPaginationFooter';

interface CatalogPickerProps {
  products: Product[];
  cartItems: OrderItem[];
  searchInputRef?: RefObject<HTMLInputElement | null>;
  autoFocusSearch?: boolean;
  clearSearchSignal?: number;
  onAdd: (product: Product) => void;
  onDecrement: (productId: string) => void;
  onTabToDelivery?: () => void;
}

const CATEGORIES: Array<'todos' | ProductCategory> = ['todos', 'esfiha_salgada', 'esfiha_doce', 'bebida', 'combo', 'outros'];

/**
 * Seletor rápido de produtos com foco inicial, navegação ↑↓, seta → ou Enter para
 * incluir e focar quantidade no carrinho, e Tab para pular ao formulário do pedido.
 */
export function CatalogPicker({
  products, cartItems, searchInputRef, autoFocusSearch = false, clearSearchSignal = 0, onAdd, onDecrement, onTabToDelivery,
}: CatalogPickerProps) {
  const [category, setCategory] = useState<'todos' | ProductCategory>('todos');
  const [search, setSearch] = useState('');
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const itemRefs = useRef<Array<HTMLLIElement | null>>([]);
  const localInputRef = useRef<HTMLInputElement | null>(null);

  const setSearchRef = (el: HTMLInputElement | null) => {
    localInputRef.current = el;
    if (searchInputRef) searchInputRef.current = el;
  };

  useEffect(() => {
    if (autoFocusSearch) localInputRef.current?.focus({ preventScroll: true });
  }, [autoFocusSearch]);

  useEffect(() => {
    if (clearSearchSignal > 0) setSearch('');
  }, [clearSearchSignal]);

  const qtyByProductId = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of cartItems) map.set(item.productId, item.quantity);
    return map;
  }, [cartItems]);

  const activeProducts = useMemo(() => {
    const byCategory = products.filter((p) => p.active && (category === 'todos' || p.category === category));
    return filterAndSortProductsByQuery(byCategory, search);
  }, [products, category, search]);
  const pagination = useListPagination(activeProducts, `${category}:${search}`, 50);

  useEffect(() => { setHighlightedIndex(0); }, [search, category]);
  useEffect(() => { itemRefs.current[highlightedIndex]?.scrollIntoView?.({ block: 'nearest' }); }, [highlightedIndex]);

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    const target = pagination.visibleItems[highlightedIndex];
    if (event.key === 'ArrowDown' && pagination.visibleItems.length > 0) {
      event.preventDefault();
      setHighlightedIndex((prev) => Math.min(pagination.visibleItems.length - 1, prev + 1));
    } else if (event.key === 'ArrowUp' && pagination.visibleItems.length > 0) {
      event.preventDefault();
      setHighlightedIndex((prev) => Math.max(0, prev - 1));
    } else if ((event.key === 'ArrowRight' || event.key === 'Enter') && target) {
      event.preventDefault();
      if (!target.unavailable) onAdd(target);
    } else if (event.key === 'ArrowLeft' && target) {
      event.preventDefault();
      if ((qtyByProductId.get(target.id) ?? 0) > 0) onDecrement(target.id);
    } else if (event.key === 'Tab' && !event.shiftKey && onTabToDelivery) {
      event.preventDefault();
      onTabToDelivery();
    }
  };

  return (
    <section className="w-full max-w-full min-w-0 overflow-hidden rounded-2xl border border-[#E6E2DC] bg-white p-3.5 sm:p-5">
      <div className="space-y-3">
        <h2 className="text-base font-bold text-[#1E1916]">Cardápio</h2>
        <div className="relative w-full min-w-0">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-5 w-5 -translate-y-1/2 text-[#78716C]" />
          <input
            ref={setSearchRef} autoFocus={autoFocusSearch} type="search" value={search}
            onChange={(e) => setSearch(e.target.value)} onKeyDown={handleKeyDown}
            placeholder="Buscar por código ou nome (↑↓ → / Enter / Tab)..." aria-label="Buscar item do cardápio"
            className="min-h-[52px] w-full rounded-xl border border-[#E6E2DC] bg-[#FAF9F6] pr-4 pl-11 text-base text-[#1E1916] placeholder:text-[#78716C] focus:border-[#B73116] focus:bg-white focus:ring-2 focus:ring-[#B73116]/30 focus:outline-none"
          />
        </div>
      </div>

      <div className="mt-3 flex max-w-full gap-1.5 overflow-x-auto pb-1">
        {CATEGORIES.map((cat) => (
          <button
            key={cat} type="button" onClick={() => setCategory(cat)}
            className={`min-h-[36px] shrink-0 whitespace-nowrap rounded-lg px-3 text-xs font-semibold transition-colors ${
              category === cat ? 'bg-[#1E1916] text-white' : 'bg-[#F5F5F4] text-[#5C534E] hover:text-[#1E1916]'
            }`}
          >
            {cat === 'todos' ? 'Todos' : PRODUCT_CATEGORY_LABELS[cat]}
          </button>
        ))}
      </div>

      {activeProducts.length === 0 ? (
        <p className="py-10 text-center text-sm text-[#5C534E]">Nenhum produto ativo encontrado.</p>
      ) : (
        <>
          <ul
            aria-label="Produtos do cardápio"
            className="mt-3 max-h-[300px] divide-y divide-[#F0EEE8] overflow-y-auto px-0.5 pr-1.5"
          >
            {pagination.visibleItems.map((product, index) => (
              <CatalogPickerItem
                key={product.id} product={product} quantity={qtyByProductId.get(product.id) ?? 0}
                highlighted={index === highlightedIndex} itemRef={(el) => { itemRefs.current[index] = el; }}
                onHighlight={() => setHighlightedIndex(index)} onAdd={onAdd} onDecrement={onDecrement}
              />
            ))}
          </ul>
          <ListPaginationFooter
            shownCount={pagination.shownCount} totalCount={pagination.totalCount} remainingCount={pagination.remainingCount}
            pageSize={pagination.pageSize} onLoadMore={pagination.loadMore} onShowAll={pagination.showAll}
          />
        </>
      )}
    </section>
  );
}
