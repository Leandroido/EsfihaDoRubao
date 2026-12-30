import { describe, expect, it } from 'vitest';
import {
  DEFAULT_BASE_PREP_MINUTES,
  DEFAULT_DELIVERY_MINUTES,
  DEFAULT_KITCHEN_CAPACITY_PER_MIN,
  DEFAULT_QUEUE_RESET_GAP_MINUTES,
  EXTRA_STOP_MINUTES,
  areOppositeRegions,
  calculateDeliveryEtaMinutes,
  calculateDurationMinutes,
  calculatePrepTimeMinutes,
  calculateQueuePrepMinutes,
  calculateRouteLegsMinutes,
  resolveProductPrepWeight,
  resolveZoneDeliveryMinutes,
} from './prepTimeMath';


describe('prepTimeMath', () => {
  describe('resolveProductPrepWeight', () => {
    it('respeita prepWeight explícito inclusive 0', () => {
      expect(resolveProductPrepWeight({ prepWeight: 2.5, category: 'esfiha_salgada', priceCents: 600 })).toBe(2.5);
      expect(resolveProductPrepWeight({ prepWeight: 0, category: 'esfiha_salgada', priceCents: 600 })).toBe(0);
    });

    it('aplica fallback 0 para bebida, brinde ou valor unitário 0 e 1 nos demais', () => {
      expect(resolveProductPrepWeight({ category: 'bebida', priceCents: 700 })).toBe(0);
      expect(resolveProductPrepWeight({ category: 'esfiha_doce', unitPriceCents: 0 })).toBe(0);
      expect(resolveProductPrepWeight({ category: 'esfiha_salgada', priceCents: 0 })).toBe(0);
      expect(resolveProductPrepWeight({ category: 'esfiha_salgada', priceCents: 600, isGift: true })).toBe(0);
      expect(resolveProductPrepWeight({ category: 'esfiha_salgada', priceCents: 600 })).toBe(1);
      expect(resolveProductPrepWeight({ prepWeight: -1, category: 'combo', priceCents: 3500 })).toBe(1);
    });
  });

  describe('resolveZoneDeliveryMinutes', () => {
    it('usa tempo do bairro, depois padrão da loja e por fim fallback de 15 min', () => {
      expect(resolveZoneDeliveryMinutes({ estimatedDeliveryMinutes: 22 }, { defaultDeliveryMinutes: 18 })).toBe(22);
      expect(resolveZoneDeliveryMinutes({}, { defaultDeliveryMinutes: 18 })).toBe(18);
      expect(resolveZoneDeliveryMinutes({ estimatedDeliveryMinutes: 0 }, { defaultDeliveryMinutes: 18 })).toBe(18);
      expect(resolveZoneDeliveryMinutes(undefined, undefined)).toBe(DEFAULT_DELIVERY_MINUTES);
      expect(resolveZoneDeliveryMinutes(null, { defaultDeliveryMinutes: -5 })).toBe(15);
    });
  });

  describe('areOppositeRegions', () => {
    it('identifica apenas norte e sul como opostas e ignora região ausente', () => {
      expect(areOppositeRegions('norte', 'sul')).toBe(true);
      expect(areOppositeRegions('sul', 'norte')).toBe(true);
      expect(areOppositeRegions('norte', 'norte')).toBe(false);
      expect(areOppositeRegions('centro', 'oeste')).toBe(false);
      expect(areOppositeRegions('norte', undefined)).toBe(false);
      expect(areOppositeRegions(undefined, undefined)).toBe(false);
    });
  });

  describe('calculatePrepTimeMinutes', () => {
    it('calcula fila vazia, fila cheia e aplica fallbacks seguros para configurações inválidas', () => {
      expect(calculatePrepTimeMinutes(0, 0)).toBe(DEFAULT_BASE_PREP_MINUTES);
      expect(calculatePrepTimeMinutes(0, 5)).toBe(10 + Math.ceil(5 / DEFAULT_KITCHEN_CAPACITY_PER_MIN));
      expect(calculatePrepTimeMinutes(12, 3, { basePrepMinutes: 8, kitchenCapacityPerMin: 3 })).toBe(13);
      expect(calculatePrepTimeMinutes(4, 2, { basePrepMinutes: -2, kitchenCapacityPerMin: 0 })).toBe(13);
    });
  });

  describe('calculateRouteLegsMinutes e calculateDeliveryEtaMinutes', () => {
    it('retorna 0 para rota vazia e o tempo do bairro para parada única', () => {
      expect(calculateRouteLegsMinutes([])).toBe(0);
      expect(calculateRouteLegsMinutes([{ minutes: 15, region: 'centro' }])).toBe(15);
    });

    it('usa max + 4 min na mesma região ou sem região', () => {
      expect(
        calculateRouteLegsMinutes([
          { minutes: 12, region: 'centro' },
          { minutes: 18, region: 'centro' },
        ]),
      ).toBe(18 + EXTRA_STOP_MINUTES);

      expect(calculateRouteLegsMinutes([{ minutes: 15 }, { minutes: 10 }])).toBe(15 + EXTRA_STOP_MINUTES);
      expect(calculateRouteLegsMinutes([{ minutes: 15, region: 'norte' }, { minutes: 10 }])).toBe(15 + EXTRA_STOP_MINUTES);
    });

    it('soma trajetos quando houver regiões opostas conhecidas (norte + sul)', () => {
      expect(
        calculateRouteLegsMinutes([
          { minutes: 15, region: 'norte' },
          { minutes: 20, region: 'sul' },
        ]),
      ).toBe(35);

      expect(
        calculateRouteLegsMinutes([
          { minutes: 12, region: 'norte' },
          { minutes: 15, region: 'norte' },
          { minutes: 18, region: 'sul' },
        ]),
      ).toBe(15 + EXTRA_STOP_MINUTES + 18);
    });

    it('considera retorno do motoboy único quando maior que o preparo', () => {
      expect(
        calculateDeliveryEtaMinutes({
          prepMinutes: 12,
          courierReturnMinutes: 20,
          stops: [{ minutes: 15, region: 'centro' }],
        }),
      ).toBe(35);

      expect(
        calculateDeliveryEtaMinutes({
          prepMinutes: 14,
          courierReturnMinutes: 6,
          stops: [{ minutes: 15, region: 'centro' }],
        }),
      ).toBe(29);
    });
  });

  describe('calculateDurationMinutes', () => {
    it('calcula minutos entre timestamps ISO ou epoch ms e rejeita entradas inválidas', () => {
      expect(calculateDurationMinutes('2026-12-30T18:00:00Z', '2026-12-30T18:14:00Z')).toBe(14);
      expect(calculateDurationMinutes(1_700_000_000_000, 1_700_000_000_000 + 23 * 60_000)).toBe(23);
      expect(calculateDurationMinutes('2026-12-30T18:15:00Z', '2026-12-30T18:10:00Z')).toBeNull();
      expect(calculateDurationMinutes(undefined, '2026-12-30T18:10:00Z')).toBeNull();
      expect(calculateDurationMinutes('invalido', '2026-12-30T18:10:00Z')).toBeNull();
    });
  });

  describe('calculateQueuePrepMinutes com controle de lote e quebra de intervalo', () => {
    const products = [{ id: 'p1', prepWeight: 1, priceCents: 600, category: 'esfiha_salgada' as const }];

    it('acumula todos os pedidos no mesmo lote quando consecutivos dentro do limite', () => {
      const orders = [
        { status: 'em_preparo', createdAt: '2026-12-30T19:00:00Z', items: [{ productId: 'p1', quantity: 2 }] },
        { status: 'em_preparo', createdAt: '2026-12-30T19:10:00Z', items: [{ productId: 'p1', quantity: 2 }] },
      ];
      const time = calculateQueuePrepMinutes(
        orders,
        products,
        { basePrepMinutes: 10, kitchenCapacityPerMin: 2, queueResetGapMinutes: 15 },
        2,
        '2026-12-30T19:20:00Z',
      );
      expect(time).toBe(13);
    });

    it('descarta pedidos anteriores ao detectar quebra de intervalo entre pedidos consecutivos', () => {
      const orders = [
        { status: 'em_preparo', createdAt: '2026-12-30T19:00:00Z', items: [{ productId: 'p1', quantity: 2 }] },
        { status: 'em_preparo', createdAt: '2026-12-30T19:20:00Z', items: [{ productId: 'p1', quantity: 2 }] },
      ];
      const time = calculateQueuePrepMinutes(
        orders,
        products,
        { basePrepMinutes: 10, kitchenCapacityPerMin: 2, queueResetGapMinutes: 15 },
        2,
        '2026-12-30T19:28:00Z',
      );
      expect(time).toBe(12);
    });

    it('calcula novo pedido como independente com tempo base cheio quando último pedido tem intervalo superior ao limite', () => {
      const orders = [
        { status: 'em_preparo', createdAt: '2026-12-30T19:00:00Z', items: [{ productId: 'p1', quantity: 4 }] },
      ];
      const time = calculateQueuePrepMinutes(
        orders,
        products,
        { basePrepMinutes: 10, kitchenCapacityPerMin: 2, queueResetGapMinutes: 15 },
        2,
        '2026-12-30T19:20:00Z',
      );
      expect(time).toBe(11);
    });

    it('aplica padrão DEFAULT_QUEUE_RESET_GAP_MINUTES (15 min) quando queueResetGapMinutes não for informado', () => {
      expect(DEFAULT_QUEUE_RESET_GAP_MINUTES).toBe(15);
      const orders = [
        { status: 'em_preparo', createdAt: '2026-12-30T19:00:00Z', items: [{ productId: 'p1', quantity: 4 }] },
      ];
      const time = calculateQueuePrepMinutes(
        orders,
        products,
        { basePrepMinutes: 10, kitchenCapacityPerMin: 2 },
        2,
        '2026-12-30T19:20:00Z',
      );
      expect(time).toBe(11);
    });
  });
});

