import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { DraftCartPanel } from '@/src/components/DraftCartPanel';
import type { OrderItem } from '@/src/types/order';

const ITEM: OrderItem = {
  productId: 'p1',
  productName: 'Esfiha Carne',
  unitPriceCents: 650,
  quantity: 1,
  notes: '',
};

describe('DraftCartPanel', () => {
  it('ajusta quantidade com setas, chama onQtyZero ao reduzir de 1 para 0 e onQtyEnter no Enter', async () => {
    const user = userEvent.setup();
    const onIncrement = vi.fn();
    const onDecrement = vi.fn();
    const onQtyEnter = vi.fn();
    const onQtyZero = vi.fn();

    render(
      <DraftCartPanel
        items={[ITEM]}
        subtotalCents={650}
        focusRequest={{ productId: 'p1', seq: 1 }}
        onIncrement={onIncrement}
        onDecrement={onDecrement}
        onSetQuantity={vi.fn()}
        onUpdateNotes={vi.fn()}
        onQtyEnter={onQtyEnter}
        onQtyZero={onQtyZero}
        onTabToDelivery={vi.fn()}
        onClear={vi.fn()}
      />,
    );

    const qtyInput = screen.getByRole('textbox', { name: /Quantidade de Esfiha Carne/i });
    expect(qtyInput).toHaveFocus();

    await user.keyboard('{ArrowRight}{ArrowUp}{Enter}');
    expect(onIncrement).toHaveBeenCalledTimes(2);
    expect(onQtyEnter).toHaveBeenCalledTimes(1);

    await user.keyboard('{ArrowLeft}');
    expect(onDecrement).toHaveBeenCalledWith('p1');
    expect(onQtyZero).toHaveBeenCalledTimes(1);
  });

  it('permite editar valor unitário inclusive para 0 e marcar item como brinde', async () => {
    const user = userEvent.setup();
    const onUpdateUnitPrice = vi.fn();
    const onToggleGift = vi.fn();

    render(
      <DraftCartPanel
        items={[ITEM]}
        subtotalCents={650}
        focusRequest={null}
        onIncrement={vi.fn()}
        onDecrement={vi.fn()}
        onSetQuantity={vi.fn()}
        onUpdateUnitPrice={onUpdateUnitPrice}
        onToggleGift={onToggleGift}
        onUpdateNotes={vi.fn()}
        onQtyEnter={vi.fn()}
        onQtyZero={vi.fn()}
        onTabToDelivery={vi.fn()}
        onClear={vi.fn()}
      />,
    );

    const priceInput = screen.getByLabelText(/Valor unitário de Esfiha Carne/i);
    await user.clear(priceInput);
    await user.type(priceInput, '5,00');
    expect(onUpdateUnitPrice).toHaveBeenLastCalledWith('p1', 500);

    await user.clear(priceInput);
    await user.type(priceInput, '0');
    expect(onUpdateUnitPrice).toHaveBeenLastCalledWith('p1', 0);

    await user.click(screen.getByRole('button', { name: /Marcar Esfiha Carne como brinde/i }));
    expect(onToggleGift).toHaveBeenCalledWith('p1');
  });

  it('retorna para busca ao pressionar Enter no campo de observação do item', async () => {
    const user = userEvent.setup();
    const onQtyEnter = vi.fn();

    render(
      <DraftCartPanel
        items={[ITEM]}
        subtotalCents={650}
        focusRequest={null}
        onIncrement={vi.fn()}
        onDecrement={vi.fn()}
        onSetQuantity={vi.fn()}
        onUpdateNotes={vi.fn()}
        onQtyEnter={onQtyEnter}
        onQtyZero={vi.fn()}
        onTabToDelivery={vi.fn()}
        onClear={vi.fn()}
      />,
    );

    const notesInput = screen.getByPlaceholderText(/Observação do item/i);
    await user.click(notesInput);
    await user.keyboard('{Enter}');
    expect(onQtyEnter).toHaveBeenCalledTimes(1);
  });

  it('pula para o campo de observação do item ao pressionar Tab na quantidade', async () => {
    const user = userEvent.setup();
    const onTabToDelivery = vi.fn();

    render(
      <DraftCartPanel
        items={[ITEM]}
        subtotalCents={650}
        focusRequest={{ productId: 'p1', seq: 1 }}
        onIncrement={vi.fn()}
        onDecrement={vi.fn()}
        onSetQuantity={vi.fn()}
        onUpdateNotes={vi.fn()}
        onQtyEnter={vi.fn()}
        onQtyZero={vi.fn()}
        onTabToDelivery={onTabToDelivery}
        onClear={vi.fn()}
      />,
    );

    expect(screen.getByRole('textbox', { name: /Quantidade de Esfiha Carne/i })).toHaveFocus();
    await user.tab();
    expect(screen.getByPlaceholderText(/Observação do item/i)).toHaveFocus();
    expect(onTabToDelivery).not.toHaveBeenCalled();
  });

  it('seleciona o número automaticamente ao clicar na quantidade e aceita apenas dígitos numéricos', async () => {
    const user = userEvent.setup();
    const onSetQuantity = vi.fn();

    render(
      <DraftCartPanel
        items={[{ ...ITEM, quantity: 12 }]}
        subtotalCents={7800}
        focusRequest={null}
        onIncrement={vi.fn()}
        onDecrement={vi.fn()}
        onSetQuantity={onSetQuantity}
        onUpdateNotes={vi.fn()}
        onQtyEnter={vi.fn()}
        onQtyZero={vi.fn()}
        onTabToDelivery={vi.fn()}
        onClear={vi.fn()}
      />,
    );

    const qtyInput = screen.getByRole('textbox', { name: /Quantidade de Esfiha Carne/i }) as HTMLInputElement;
    await user.click(qtyInput);
    expect(qtyInput.selectionStart).toBe(0);
    expect(qtyInput.selectionEnd).toBe(2);

    await user.keyboard('a-.,e');
    expect(qtyInput.value).toBe('12');

    await user.keyboard('7');
    expect(onSetQuantity).toHaveBeenCalledWith('p1', 7);
    expect(qtyInput.value).toBe('7');
  });
});
