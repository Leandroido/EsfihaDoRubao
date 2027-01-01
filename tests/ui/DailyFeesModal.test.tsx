import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { DailyFeesModal } from '@/src/components/DailyFeesModal';
import type { DailyFeesReport } from '@/src/types/order';

const REPORT: DailyFeesReport = {
  date: '2026-12-21',
  totalFeesCents: 1300,
  orders: [
    {
      id: 'o1',
      orderNumber: '1930-00',
      operationDate: '2026-12-21',
      status: 'concluido',
      fulfillmentType: 'delivery',
      items: [],
      customerName: 'Ana',
      customerPhone: '',
      address: { street: 'Rua A', number: '10', neighborhood: 'Centro', complement: '' },
      subtotalCents: 2000,
      deliveryFeeCents: 600,
      totalCents: 2600,
      paymentMethod: 'pix',
      changeForCents: null,
      changeDueCents: 0,
      notes: '',
      ownerId: 'u1',
      createdAt: '2026-12-21T22:30:00.000Z',
      updatedAt: '2026-12-21T22:30:00.000Z',
    },
    {
      id: 'o2',
      orderNumber: '2010-00',
      operationDate: '2026-12-21',
      status: 'em_preparo',
      fulfillmentType: 'delivery',
      items: [],
      customerName: 'Pedro',
      customerPhone: '',
      address: { street: 'Av. B', number: '20', neighborhood: 'Indaiá', complement: '' },
      subtotalCents: 1500,
      deliveryFeeCents: 700,
      totalCents: 2200,
      paymentMethod: 'dinheiro',
      changeForCents: null,
      changeDueCents: 0,
      notes: '',
      ownerId: 'u1',
      createdAt: '2026-12-21T23:10:00.000Z',
      updatedAt: '2026-12-21T23:10:00.000Z',
    },
  ],
};

describe('DailyFeesModal', () => {
  it('exibe lista de taxas, total, permite trocar largura e aciona impressão', async () => {
    const user = userEvent.setup();
    const onChangeWidth = vi.fn();
    const onPrint = vi.fn();
    const onClose = vi.fn();

    render(
      <DailyFeesModal
        report={REPORT}
        open
        width="80mm"
        onChangeWidth={onChangeWidth}
        onPrint={onPrint}
        onClose={onClose}
      />,
    );

    expect(screen.getByText(/TAXAS DE ENTREGA/i)).toBeInTheDocument();
    expect(screen.getByText('Centro')).toBeInTheDocument();
    expect(screen.getByText('Indaiá')).toBeInTheDocument();
    expect(screen.getAllByText(/13,00/).length).toBeGreaterThanOrEqual(1);

    const reportText = screen.getByRole('article', { name: /Relatório térmico das taxas do dia/i }).textContent ?? '';
    expect(reportText.indexOf('Centro')).toBeLessThan(reportText.indexOf('#1930-00'));
    expect(reportText.indexOf('Indaiá')).toBeLessThan(reportText.indexOf('#2010-00'));

    const printBtn = screen.getByRole('button', { name: /Imprimir taxas/i });
    expect(printBtn).toHaveFocus();

    await user.click(screen.getByRole('button', { name: '58mm' }));
    expect(onChangeWidth).toHaveBeenCalledWith('58mm');

    await user.click(printBtn);
    expect(onPrint).toHaveBeenCalledTimes(1);

    await user.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('separa taxas por motoboy com subtotal e deixa pedidos sem motoboy por último', () => {
    const groupedReport: DailyFeesReport = {
      date: '2026-12-21',
      totalFeesCents: 2000,
      orders: [
        { ...REPORT.orders[0], id: 'o1', motoboyExpenseTypeId: 'm1', motoboyName: 'Motoboy A', deliveryFeeCents: 600 },
        { ...REPORT.orders[1], id: 'o2', motoboyExpenseTypeId: 'm2', motoboyName: 'Motoboy B', deliveryFeeCents: 700 },
        { ...REPORT.orders[0], id: 'o3', orderNumber: '2100-00', motoboyExpenseTypeId: null, motoboyName: null, deliveryFeeCents: 700 },
      ],
    };

    render(
      <DailyFeesModal
        report={groupedReport}
        open
        width="80mm"
        onChangeWidth={vi.fn()}
        onPrint={vi.fn()}
        onClose={vi.fn()}
      />,
    );

    const text = screen.getByRole('article', { name: /Relatório térmico das taxas do dia/i }).textContent ?? '';
    expect(text).toContain('Motoboy A');
    expect(text).toContain('Motoboy B');
    expect(text).toContain('Sem motoboy');
    expect(text.indexOf('Motoboy A')).toBeLessThan(text.indexOf('Motoboy B'));
    expect(text.indexOf('Motoboy B')).toBeLessThan(text.indexOf('Sem motoboy'));
  });

  it('exibe resumo financeiro (Diária, Taxas e TOTAL GERAL) apenas uma vez no rodapé sem bloco duplicado', () => {
    const reportWithDaily: DailyFeesReport = {
      date: '2026-12-21',
      totalFeesCents: 1300,
      motoboys: [{ staffMemberId: 'm1', staffName: 'Motoboy A', dailyRateCents: 8000 }],
      orders: [
        { ...REPORT.orders[0], id: 'o1', motoboyExpenseTypeId: 'm1', motoboyName: 'Motoboy A', deliveryFeeCents: 600 },
        { ...REPORT.orders[1], id: 'o2', deliveryFeeCents: 700 },
      ],
    };

    render(
      <DailyFeesModal
        report={reportWithDaily}
        open
        width="80mm"
        onChangeWidth={vi.fn()}
        onPrint={vi.fn()}
        onClose={vi.fn()}
      />,
    );

    const article = screen.getByRole('article', { name: /Relatório térmico das taxas do dia/i });
    const text = article.textContent ?? '';
    expect(text).toContain('Diária');
    expect(text).toContain('Taxas');
    expect(text).not.toContain('Diária + taxas');
    expect(text.match(/Diária/g)).toHaveLength(1);
    expect(text.match(/Taxas/g)).toHaveLength(1);
    expect(text.match(/TOTAL GERAL/g)).toHaveLength(1);
    expect(text).toContain('80,00');
    expect(text).toContain('86,00');
    expect(text).toContain('13,00');
    expect(text).toContain('93,00');
  });

  it('com múltiplos motoboys com diária, mantém o resumo total apenas no rodapé', () => {
    const multiDailyReport: DailyFeesReport = {
      date: '2026-12-21',
      totalFeesCents: 1300,
      motoboys: [
        { staffMemberId: 'm1', staffName: 'Motoboy A', dailyRateCents: 8000 },
        { staffMemberId: 'm2', staffName: 'Motoboy B', dailyRateCents: 6000 },
      ],
      orders: [
        { ...REPORT.orders[0], id: 'o1', motoboyExpenseTypeId: 'm1', motoboyName: 'Motoboy A', deliveryFeeCents: 600 },
        { ...REPORT.orders[1], id: 'o2', motoboyExpenseTypeId: 'm2', motoboyName: 'Motoboy B', deliveryFeeCents: 700 },
      ],
    };

    render(
      <DailyFeesModal
        report={multiDailyReport}
        open
        width="80mm"
        onChangeWidth={vi.fn()}
        onPrint={vi.fn()}
        onClose={vi.fn()}
      />,
    );

    const text = screen.getByRole('article', { name: /Relatório térmico das taxas do dia/i }).textContent ?? '';
    expect(text).not.toContain('Diária + taxas');
    expect(text.match(/Taxas/g)).toHaveLength(1);
    expect(text.match(/Diárias/g)).toHaveLength(1);
    expect(text.match(/TOTAL GERAL/g)).toHaveLength(1);
    expect(text).toContain('140,00');
    expect(text).toContain('153,00');
  });
});
