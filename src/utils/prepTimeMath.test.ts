import { describe, expect, it } from 'vitest';
import {
  DEFAULT_DELIVERY_MINUTES,
  DEFAULT_ESFIHAS_PER_TRAY,
  DEFAULT_OVEN_BAKE_MINUTES,
  DEFAULT_OVEN_TRAY_CAPACITY,
  DEFAULT_PACKAGING_MINUTES,
  DEFAULT_PREP_STAFF_COUNT,
  DEFAULT_QUEUE_RESET_GAP_MINUTES,
  DEFAULT_TRAY_PREP_MINUTES,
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
    it('calcula tempo de cozinha por formas, bancada (equipe), forno e embalagem com fallbacks seguros', () => {
      expect(DEFAULT_ESFIHAS_PER_TRAY).toBe(15);
      expect(DEFAULT_OVEN_TRAY_CAPACITY).toBe(4);
      expect(DEFAULT_TRAY_PREP_MINUTES).toBe(17);
      expect(DEFAULT_PREP_STAFF_COUNT).toBe(1);
      expect(DEFAULT_OVEN_BAKE_MINUTES).toBe(7);
      expect(DEFAULT_PACKAGING_MINUTES).toBe(3);

      expect(calculatePrepTimeMinutes(0, 0)).toBe(0);
      // 10 un -> 1 forma -> bancada 17 + forno 7 + embalagem 3 = 27
      expect(calculatePrepTimeMinutes(0, 10)).toBe(27);
      // 30 un -> 2 formas, 2 pessoas -> bancada 17 + forno 7 + embalagem 3 = 27
      expect(calculatePrepTimeMinutes(20, 10, { prepStaffCount: 2 })).toBe(27);
      // 61 un -> 5 formas (forno 2 fornadas) -> bancada 85 + forno 14 + embalagem 3 = 102
      expect(calculatePrepTimeMinutes(61, 0)).toBe(102);
      // Valores inválidos caem nos padrões seguros; packagingMinutes 0 é permitido
      expect(calculatePrepTimeMinutes(15, 0, { esfihasPerTray: 0, ovenTrayCapacity: -1, trayPrepMinutes: 0, prepStaffCount: 0, ovenBakeMinutes: 0, packagingMinutes: 0 })).toBe(24);
      // 2 formas com 3 pessoas -> ceil(34/3 + 7 + 3) = ceil(21.33) = 22
      expect(calculatePrepTimeMinutes(16, 0, { prepStaffCount: 3 })).toBe(22);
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
    const products = [
      { id: 'p1', prepWeight: 1, priceCents: 600, category: 'esfiha_salgada' as const },
      { id: 'beb1', priceCents: 700, category: 'bebida' as const },
    ];

    it('acumula unidades de forno no mesmo lote e ignora bebidas', () => {
      const orders = [
        { status: 'em_preparo', createdAt: '2026-12-30T19:00:00Z', items: [{ productId: 'p1', quantity: 10 }, { productId: 'beb1', quantity: 5 }] },
        { status: 'em_preparo', createdAt: '2026-12-30T19:10:00Z', items: [{ productId: 'p1', quantity: 10 }] },
      ];
      // 20 esfihas + 0 bebidas + 2 = 22 -> 2 formas -> 34 + 7 + 3 = 44
      const time = calculateQueuePrepMinutes(orders, products, { queueResetGapMinutes: 15 }, 2, '2026-12-30T19:20:00Z');
      expect(time).toBe(44);
    });

    it('descarta pedidos anteriores ao detectar quebra de intervalo entre pedidos consecutivos', () => {
      const orders = [
        { status: 'em_preparo', createdAt: '2026-12-30T19:00:00Z', items: [{ productId: 'p1', quantity: 20 }] },
        { status: 'em_preparo', createdAt: '2026-12-30T19:20:00Z', items: [{ productId: 'p1', quantity: 5 }] },
      ];
      // Só o último lote (5 + 2 = 7) -> 1 forma -> 27
      const time = calculateQueuePrepMinutes(orders, products, { queueResetGapMinutes: 15 }, 2, '2026-12-30T19:28:00Z');
      expect(time).toBe(27);
    });

    it('calcula novo pedido como independente quando último pedido ultrapassa o limite', () => {
      const orders = [
        { status: 'em_preparo', createdAt: '2026-12-30T19:00:00Z', items: [{ productId: 'p1', quantity: 30 }] },
      ];
      // 0 + 2 -> 1 forma -> 27
      const time = calculateQueuePrepMinutes(orders, products, { queueResetGapMinutes: 15 }, 2, '2026-12-30T19:20:00Z');
      expect(time).toBe(27);
    });

    it('aplica padrão DEFAULT_QUEUE_RESET_GAP_MINUTES (15 min) e permite ajustar prepStaffCount', () => {
      expect(DEFAULT_QUEUE_RESET_GAP_MINUTES).toBe(15);
      const orders = [
        { status: 'em_preparo', createdAt: '2026-12-30T19:00:00Z', items: [{ productId: 'p1', quantity: 30 }] },
      ];
      // 30 un -> 2 formas, 2 pessoas -> 17 + 7 + 3 = 27
      expect(calculateQueuePrepMinutes(orders, products, { prepStaffCount: 2 }, 0, '2026-12-30T19:05:00Z')).toBe(27);
    });
  });
});

