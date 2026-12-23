import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { CatalogProductsTab } from '@/src/components/CatalogProductsTab';
import type { Product } from '@/src/types/catalog';

const BASE_PRODUCTS: Product[] = [
  {
    id: 'p1',
    code: '01',
    name: 'Esfiha Carne',
    category: 'esfiha_salgada',
    priceCents: 650,
    costCents: 250,
    ingredients: [
      { ingredientId: 'i1', ingredientName: 'Carne', unit: 'g', quantity: 50, unitCostCents: 5, totalCostCents: 250 },
    ],
    active: true,
    ownerId: 'u1',
    createdAt: '2026-12-21T00:00:00.000Z',
    updatedAt: '2026-12-21T00:00:00.000Z',
  },
  {
    id: 'p2',
    code: '02',
    name: 'Refrigerante Lata',
    category: 'bebida',
    priceCents: 800,
    costCents: 0,
    ingredients: [],
    active: true,
    ownerId: 'u1',
    createdAt: '2026-12-21T00:00:00.000Z',
    updatedAt: '2026-12-21T00:00:00.000Z',
  },
  {
    id: 'c1',
    name: 'Combo 2 Carne',
    category: 'combo',
    priceCents: 1200,
    costCents: 500,
    isComposite: true,
    components: [{ productId: 'p1', productName: 'Esfiha Carne', quantity: 2, unitCostCents: 250, totalCostCents: 500 }],
    active: true,
    ownerId: 'u1',
    createdAt: '2026-12-21T00:00:00.000Z',
    updatedAt: '2026-12-21T00:00:00.000Z',
  },
];

describe('CatalogProductsTab', () => {
  it('exibe lucro nos produtos com ingredientes e nos compostos com componentes de custo conhecido', () => {
    render(
      <CatalogProductsTab
        products={BASE_PRODUCTS}
        onCreate={vi.fn()}
        onEdit={vi.fn()}
        onToggleActive={vi.fn()}
        onToggleUnavailable={vi.fn()}
      />,
    );

    expect(screen.getByText(/Lucro R\$\s*4,00/)).toBeInTheDocument();
    expect(screen.queryByText(/Lucro R\$\s*8,00/)).not.toBeInTheDocument();
    expect(screen.getByText('Composto')).toBeInTheDocument();
    expect(screen.getByText('2x Esfiha Carne')).toBeInTheDocument();
    expect(screen.getByText(/Lucro R\$\s*7,00/)).toBeInTheDocument();
  });
});

describe('CatalogProductsTab.codigo', () => {
  it('exibe o código ao lado do produto, filtra por código e aciona geração de códigos faltantes', async () => {
    const user = userEvent.setup();
    const onGenerateMissingCodes = vi.fn();
    render(
      <CatalogProductsTab
        products={BASE_PRODUCTS}
        onCreate={vi.fn()}
        onEdit={vi.fn()}
        onGenerateMissingCodes={onGenerateMissingCodes}
        onToggleActive={vi.fn()}
        onToggleUnavailable={vi.fn()}
      />,
    );

    expect(screen.getByText('01')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Gerar códigos' }));
    expect(onGenerateMissingCodes).toHaveBeenCalledTimes(1);

    await user.type(screen.getByRole('searchbox', { name: /Buscar produto cadastrado/i }), '02');
    expect(screen.getByText('Refrigerante Lata')).toBeInTheDocument();
    expect(screen.queryByText('Esfiha Carne')).not.toBeInTheDocument();
  });
});
