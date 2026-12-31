import { describe, expect, it } from 'vitest';
import type { DeliveryZone } from '../types/catalog';
import type { Order } from '../types/order';
import { buildDeliveryRoutePlan } from './deliveryRouteUrl';

function makeOrder(overrides: Partial<Order> & Pick<Order, 'id' | 'orderNumber' | 'address'>): Order {
  return {
    operationDate: '2026-12-30',
    status: 'saiu_para_entrega',
    fulfillmentType: 'delivery',
    items: [{ productId: 'p1', productName: 'Esfiha Carne', unitPriceCents: 600, quantity: 2, notes: '' }],
    customerName: 'Cliente Teste',
    customerPhone: '11999990000',
    subtotalCents: 1200,
    deliveryFeeCents: 500,
    totalCents: 1700,
    paymentMethod: 'pix',
    changeForCents: null,
    changeDueCents: 0,
    notes: '',
    ownerId: 'u1',
    createdAt: '2026-12-30T18:00:00Z',
    updatedAt: '2026-12-30T18:00:00Z',
    ...overrides,
  };
}

function makeZone(overrides: Partial<DeliveryZone> & Pick<DeliveryZone, 'id' | 'neighborhood'>): DeliveryZone {
  return {
    feeCents: 500,
    active: true,
    ownerId: 'u1',
    createdAt: '2026-12-30T18:00:00Z',
    updatedAt: '2026-12-30T18:00:00Z',
    ...overrides,
  };
}

describe('deliveryRouteUrl', () => {
  it('retorna plano vazio quando não há pedidos ativos', () => {
    const plan = buildDeliveryRoutePlan({
      storeAddress: 'Rua da Esfiha, 100, Centro',
      orders: [],
      zones: [],
    });

    expect(plan.orderedOrders).toEqual([]);
    expect(plan.url).toBe('');
    expect(plan.whatsappText).toBe('');
    expect(plan.hasOppositeRegions).toBe(false);
    expect(plan.estimatedRouteMinutes).toBe(0);
  });

  it('ordena agrupando por região (sem região no grupo intermediário) e menor tempo de bairro', () => {
    const zones: DeliveryZone[] = [
      makeZone({ id: 'z1', neighborhood: 'Vila Norte', region: 'norte', estimatedDeliveryMinutes: 18 }),
      makeZone({ id: 'z2', neighborhood: 'Jardim Norte', region: 'norte', estimatedDeliveryMinutes: 12 }),
      makeZone({ id: 'z3', neighborhood: 'Centro', region: 'centro', estimatedDeliveryMinutes: 10 }),
      makeZone({ id: 'z4', neighborhood: 'Bairro Novo' }),
      makeZone({ id: 'z5', neighborhood: 'Parque Sul', region: 'sul', estimatedDeliveryMinutes: 20 }),
      makeZone({ id: 'z6', neighborhood: 'Vila Oeste', region: 'oeste', estimatedDeliveryMinutes: 16 }),
    ];

    const orders: Order[] = [
      makeOrder({ id: 'o1', orderNumber: '1800-01', customerName: 'Ana', address: { street: 'Rua Sul', number: '1', neighborhood: 'Parque Sul', complement: '' } }),
      makeOrder({ id: 'o2', orderNumber: '1800-02', customerName: 'Beto', address: { street: 'Rua Sem', number: '2', neighborhood: 'Bairro Novo', complement: '' } }),
      makeOrder({ id: 'o3', orderNumber: '1800-03', customerName: 'Caio', address: { street: 'Rua N1', number: '3', neighborhood: 'Vila Norte', complement: '' } }),
      makeOrder({ id: 'o4', orderNumber: '1800-04', customerName: 'Duda', address: { street: 'Rua Oeste', number: '4', neighborhood: 'Vila Oeste', complement: '' } }),
      makeOrder({ id: 'o5', orderNumber: '1800-05', customerName: 'Eva', address: { street: 'Rua Centro', number: '5', neighborhood: 'Centro', complement: '' } }),
      makeOrder({ id: 'o6', orderNumber: '1800-06', customerName: 'Fabi', address: { street: 'Rua N2', number: '6', neighborhood: 'Jardim Norte', complement: '' } }),
    ];

    const plan = buildDeliveryRoutePlan({
      storeAddress: 'Av. Principal, 50, Centro',
      orders,
      zones,
      defaultDeliveryMinutes: 14,
    });

    expect(plan.orderedOrders.map((o) => o.id)).toEqual(['o6', 'o3', 'o5', 'o2', 'o4', 'o1']);
    expect(plan.stops[3].region).toBeUndefined();
    expect(plan.stops[3].estimatedMinutes).toBe(14);
    expect(plan.hasOppositeRegions).toBe(true);
    expect(plan.url.startsWith('https://www.google.com/maps/dir/')).toBe(true);
    expect(plan.url).toContain(encodeURIComponent('Av. Principal, 50, Centro'));
    expect(plan.url).toContain(encodeURIComponent('Rua N2, 6 - Jardim Norte, Caraguatatuba - SP'));
    expect(plan.whatsappText).toContain('atenção: regiões opostas na mesma saída');
    expect(plan.whatsappText).toContain('#1800-06 - Fabi [norte] (12 min)');
    expect(plan.whatsappText).toContain('#1800-02 - Beto (14 min)');
    expect(plan.whatsappText).toContain(`Mapa: ${plan.url}`);
    expect(plan.whatsappText.indexOf(`Mapa: ${plan.url}`)).toBeLessThan(plan.whatsappText.indexOf('1. #1800-06'));
    expect(plan.whatsappText).toContain('------------------------------');
  });

  it('não acusa regiões opostas quando há apenas bairros sem região ou mesma região', () => {
    const orders: Order[] = [
      makeOrder({ id: 'o1', orderNumber: '1900-01', address: { street: 'Rua A', number: '10', neighborhood: 'Bairro X', complement: '', city: 'São Paulo', state: 'SP' } }),
      makeOrder({ id: 'o2', orderNumber: '1900-02', address: { street: 'Rua B', number: '20', neighborhood: 'Bairro Y', complement: '' } }),
    ];

    const plan = buildDeliveryRoutePlan({
      storeAddress: 'Rua da Loja, 1, Centro',
      orders,
    });

    expect(plan.hasOppositeRegions).toBe(false);
    expect(plan.estimatedRouteMinutes).toBe(19);
    expect(plan.whatsappText).not.toContain('regiões opostas');
    expect(plan.stops[0].estimatedMinutes).toBe(15);
    expect(plan.url).toBe(
      `https://www.google.com/maps/dir/${[
        'Rua da Loja, 1, Centro',
        'Rua A, 10 - Bairro X, São Paulo - SP',
        'Rua B, 20 - Bairro Y, Caraguatatuba - SP',
      ].map(encodeURIComponent).join('/')}`,
    );
  });

  it('filtra apenas delivery em saiu_para_entrega e formata pagamento/cobrança para todos os canais e métodos', () => {
    const orders: Order[] = [
      makeOrder({
        id: 'o1', orderNumber: '001', paymentMethod: 'dinheiro', totalCents: 3500, changeForCents: 5000, changeDueCents: 1500,
        notes: 'Sem campainha', address: { street: 'Rua A', number: '1', neighborhood: 'Centro', complement: 'Apto 2' },
      }),
      makeOrder({
        id: 'o2', orderNumber: '002', paymentMethod: 'cartao_debito', totalCents: 2800,
        address: { street: 'Rua B', number: '2', neighborhood: 'Centro', complement: '' },
      }),
      makeOrder({ id: 'o3', orderNumber: '003', paymentMethod: 'pix', totalCents: 4000, address: { street: 'Rua C', number: '3', neighborhood: 'Centro', complement: '' } }),
      makeOrder({ id: 'o4', orderNumber: '004', paymentMethod: 'a_prazo', totalCents: 4500, address: { street: 'Rua D', number: '4', neighborhood: 'Centro', complement: '' } }),
      makeOrder({ id: 'o5', orderNumber: '005', channel: '99', paymentMethod: '99', totalCents: 4200, address: { street: 'Rua E', number: '5', neighborhood: 'Centro', complement: '' } }),
      makeOrder({ id: 'o6', orderNumber: '006', channel: 'ifood', paymentMethod: 'ifood', totalCents: 5100, address: { street: 'Rua F', number: '6', neighborhood: 'Centro', complement: '' } }),
      makeOrder({
        id: 'o6b', orderNumber: '006B', channel: 'ifood', paymentMethod: 'dinheiro', totalCents: 3000, appCustomerPaidCents: 4800,
        changeForCents: 5000, changeDueCents: 200, address: { street: 'Rua F2', number: '62', neighborhood: 'Centro', complement: '' },
      }),
      makeOrder({ id: 'o7', orderNumber: '007', status: 'em_preparo', address: { street: 'Rua G', number: '7', neighborhood: 'Centro', complement: '' } }),
      makeOrder({ id: 'o8', orderNumber: '008', fulfillmentType: 'retirada', address: { street: '', number: '', neighborhood: '', complement: '' } }),
    ];

    const plan = buildDeliveryRoutePlan({ storeAddress: 'Rua Loja, 10', orders });

    expect(plan.orderedOrders.map((o) => o.id)).toEqual(['o1', 'o2', 'o3', 'o4', 'o5', 'o6', 'o6b']);
    expect(plan.stops[0].paymentSummary).toMatch(/^Dinheiro — Cobrar R\$\s*35,00 \(Troco p\/ R\$\s*50,00 -> levar R\$\s*15,00\)$/);
    expect(plan.stops[1].paymentSummary).toMatch(/^Cartão de Débito — Cobrar R\$\s*28,00$/);
    expect(plan.stops[2].paymentSummary).toMatch(/^Pix — Cobrar R\$\s*40,00$/);
    expect(plan.stops[3].paymentSummary).toMatch(/^A prazo — R\$\s*45,00 \(Não cobrar na entrega\)$/);
    expect(plan.stops[4].paymentSummary).toBe('99 — Pago pelo app (Não cobrar na entrega)');
    expect(plan.stops[5].paymentSummary).toBe('iFood — Pago pelo app (Não cobrar na entrega)');
    expect(plan.stops[6].paymentSummary).toMatch(/^iFood — Cobrar em DINHEIRO: R\$\s*48,00 \(Troco p\/ R\$\s*50,00 -> levar R\$\s*2,00\)$/);

    expect(plan.whatsappText).toContain('Endereço: Rua A, 1 - Centro, Caraguatatuba - SP (Apto 2)\nGoogle Maps: https://www.google.com/maps/search/?api=1&query=');
    expect(plan.whatsappText).toContain('Obs: Sem campainha');
    expect(plan.whatsappText).toMatch(/Pagamento: Dinheiro — Cobrar R\$\s*35,00 \(Troco p\/ R\$\s*50,00 -> levar R\$\s*15,00\)/);
    expect(plan.whatsappText).toMatch(/Pagamento: Cartão de Débito — Cobrar R\$\s*28,00/);
    expect(plan.whatsappText).toMatch(/Pagamento: Pix — Cobrar R\$\s*40,00/);
    expect(plan.whatsappText).toMatch(/Pagamento: A prazo — R\$\s*45,00 \(Não cobrar na entrega\)/);
    expect(plan.whatsappText).toContain('Pagamento: 99 — Pago pelo app (Não cobrar na entrega)');
    expect(plan.whatsappText).toContain('Pagamento: iFood — Pago pelo app (Não cobrar na entrega)');
    expect(plan.whatsappText).toMatch(/Pagamento: iFood — Cobrar em DINHEIRO: R\$\s*48,00 \(Troco p\/ R\$\s*50,00 -> levar R\$\s*2,00\)/);
    expect(plan.whatsappText).not.toMatch(/42,00|51,00|30,00/);
  });

  it('calcula estimatedRouteMinutes usando max+4 na mesma região e soma em regiões opostas', () => {
    const zones: DeliveryZone[] = [
      makeZone({ id: 'zn1', neighborhood: 'Norte A', region: 'norte', estimatedDeliveryMinutes: 12 }),
      makeZone({ id: 'zn2', neighborhood: 'Norte B', region: 'norte', estimatedDeliveryMinutes: 18 }),
      makeZone({ id: 'zs1', neighborhood: 'Sul A', region: 'sul', estimatedDeliveryMinutes: 20 }),
    ];

    const sameRegionPlan = buildDeliveryRoutePlan({
      storeAddress: 'Rua Loja, 1',
      zones,
      orders: [
        makeOrder({ id: 'o1', orderNumber: '001', address: { street: 'R1', number: '1', neighborhood: 'Norte A', complement: '' } }),
        makeOrder({ id: 'o2', orderNumber: '002', address: { street: 'R2', number: '2', neighborhood: 'Norte B', complement: '' } }),
        makeOrder({ id: 'o3', orderNumber: '003', status: 'pronto', address: { street: 'R3', number: '3', neighborhood: 'Sul A', complement: '' } }),
      ],
    });
    expect(sameRegionPlan.orderedOrders.map((o) => o.id)).toEqual(['o1', 'o2']);
    expect(sameRegionPlan.estimatedRouteMinutes).toBe(22);

    const oppositePlan = buildDeliveryRoutePlan({
      storeAddress: 'Rua Loja, 1',
      zones,
      orders: [
        makeOrder({ id: 'o1', orderNumber: '001', address: { street: 'R1', number: '1', neighborhood: 'Norte A', complement: '' } }),
        makeOrder({ id: 'o2', orderNumber: '002', address: { street: 'R2', number: '2', neighborhood: 'Norte B', complement: '' } }),
        makeOrder({ id: 'o3', orderNumber: '003', address: { street: 'R3', number: '3', neighborhood: 'Sul A', complement: '' } }),
      ],
    });
    expect(oppositePlan.estimatedRouteMinutes).toBe(42);
  });

  it('preserva a ordem manual das paradas quando preserveOrder é true', () => {
    const zones: DeliveryZone[] = [
      makeZone({ id: 'zn', neighborhood: 'Norte A', region: 'norte', estimatedDeliveryMinutes: 10 }),
      makeZone({ id: 'zs', neighborhood: 'Sul A', region: 'sul', estimatedDeliveryMinutes: 20 }),
    ];
    const orders: Order[] = [
      makeOrder({ id: 'o-sul', orderNumber: '002', customerName: 'Beto', address: { street: 'Rua Sul', number: '2', neighborhood: 'Sul A', complement: '' } }),
      makeOrder({ id: 'o-norte', orderNumber: '001', customerName: 'Ana', address: { street: 'Rua Norte', number: '1', neighborhood: 'Norte A', complement: '' } }),
    ];

    const plan = buildDeliveryRoutePlan({
      storeAddress: 'Rua Loja, 1',
      zones,
      orders,
      preserveOrder: true,
    });

    expect(plan.orderedOrders.map((o) => o.id)).toEqual(['o-sul', 'o-norte']);
    expect(plan.url).toBe(
      `https://www.google.com/maps/dir/${[
        'Rua Loja, 1',
        'Rua Sul, 2 - Sul A, Caraguatatuba - SP',
        'Rua Norte, 1 - Norte A, Caraguatatuba - SP',
      ].map(encodeURIComponent).join('/')}`,
    );
    expect(plan.whatsappText.indexOf('1. #002 - Beto')).toBeGreaterThan(-1);
    expect(plan.whatsappText.indexOf('1. #002 - Beto')).toBeLessThan(plan.whatsappText.indexOf('2. #001 - Ana'));
  });
});

