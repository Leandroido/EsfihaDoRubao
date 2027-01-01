import { useMemo, useState } from 'react';
import { AlertTriangle, Route } from 'lucide-react';
import type { DeliveryZone } from '@/src/types/catalog';
import type { Order } from '@/src/types/order';
import type { StoreSettings } from '@/src/types/settings';
import type { DailyStaffEntry } from '@/src/types/staff';
import { buildDeliveryRoutePlan, type DeliveryRoutePlan } from '@/src/utils/deliveryRouteUrl';
import { MotoboyRouteModal } from './MotoboyRouteModal';

interface CourierRoutesBarProps {
  orders: readonly Order[];
  motoboys: readonly DailyStaffEntry[];
  zones?: DeliveryZone[];
  storeSettings: StoreSettings | null;
}

interface CourierRouteEntry {
  key: string;
  name: string;
  plan: DeliveryRoutePlan;
}

const ROUTE_ORDER_STORAGE_KEY = 'esfihadorubao:motoboy-route-order';

function loadSavedRouteOrders(): Record<string, string[]> {
  try {
    const raw = sessionStorage.getItem(ROUTE_ORDER_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, string[]>) : {};
  } catch {
    return {};
  }
}

function saveRouteOrders(map: Record<string, string[]>): void {
  try {
    sessionStorage.setItem(ROUTE_ORDER_STORAGE_KEY, JSON.stringify(map));
  } catch { /* sessionStorage indisponível */ }
}

/** Exibe botões por motoboy no topo da fila para abrir o modal de rota com reordenação manual e cópia para WhatsApp. */
export function CourierRoutesBar({ orders, motoboys, zones = [], storeSettings }: CourierRoutesBarProps) {
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [manualOrdersByKey, setManualOrdersByKey] = useState<Record<string, string[]>>(() => loadSavedRouteOrders());

  const routes = useMemo<CourierRouteEntry[]>(() => {
    const dispatched = orders.filter(
      (o) => o.fulfillmentType === 'delivery' && o.status === 'saiu_para_entrega' && (o.motoboyExpenseTypeId || o.motoboyName),
    );
    if (dispatched.length === 0) return [];
    const grouped = new Map<string, { name: string; orders: Order[] }>();
    for (const order of dispatched) {
      const key = order.motoboyExpenseTypeId ?? `name:${order.motoboyName}`;
      const label = order.motoboyName?.trim() || motoboys.find((m) => m.staffMemberId === order.motoboyExpenseTypeId)?.staffName || 'Motoboy';
      const entry = grouped.get(key) ?? { name: label, orders: [] };
      entry.orders.push(order);
      grouped.set(key, entry);
    }
    const storeAddress = storeSettings?.storeAddress ?? '';
    const defaultDeliveryMinutes = storeSettings?.defaultDeliveryMinutes;
    return [...grouped.entries()].map(([key, entry]) => {
      const defaultPlan = buildDeliveryRoutePlan({ storeAddress, orders: entry.orders, zones, defaultDeliveryMinutes });
      const savedIds = manualOrdersByKey[key];
      const byId = new Map(defaultPlan.orderedOrders.map((o) => [o.id, o]));
      const hasSameIds = Boolean(savedIds) && savedIds.length === byId.size && new Set(savedIds).size === byId.size && savedIds.every((id) => byId.has(id));
      const plan = hasSameIds
        ? buildDeliveryRoutePlan({ storeAddress, orders: savedIds.map((id) => byId.get(id)!), zones, defaultDeliveryMinutes, preserveOrder: true })
        : defaultPlan;
      return { key, name: entry.name, plan };
    });
  }, [orders, motoboys, zones, storeSettings, manualOrdersByKey]);

  const activeEntry = routes.find((entry) => entry.key === selectedKey) ?? null;

  const handleMoveStop = (fromIndex: number, toIndex: number) => {
    if (!activeEntry) return;
    const ids = activeEntry.plan.orderedOrders.map((o) => o.id);
    if (fromIndex < 0 || toIndex < 0 || fromIndex >= ids.length || toIndex >= ids.length) return;
    const reordered = [...ids];
    const [moved] = reordered.splice(fromIndex, 1);
    reordered.splice(toIndex, 0, moved);
    setManualOrdersByKey((prev) => {
      const next = { ...prev, [activeEntry.key]: reordered };
      saveRouteOrders(next);
      return next;
    });
  };

  if (routes.length === 0) return null;

  return (
    <>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {routes.map((entry) => {
          const count = entry.plan.orderedOrders.length;
          return (
            <button
              key={entry.key}
              type="button"
              onClick={() => setSelectedKey(entry.key)}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#E6E2DC] bg-white px-3 text-xs font-semibold text-[#1E1916] transition-colors hover:border-[#B73116] hover:bg-[#FAF9F6]"
            >
              <Route className="h-3.5 w-3.5 shrink-0 text-[#B73116]" />
              <span>Rota {entry.name} ({count} • ~{entry.plan.estimatedRouteMinutes} min)</span>
              {entry.plan.hasOppositeRegions && <AlertTriangle aria-label="Regiões opostas" className="h-3.5 w-3.5 shrink-0 text-amber-600" />}
            </button>
          );
        })}
      </div>

      <MotoboyRouteModal
        open={Boolean(activeEntry)}
        motoboyName={activeEntry?.name ?? ''}
        plan={activeEntry?.plan ?? null}
        onMoveStop={handleMoveStop}
        onClose={() => setSelectedKey(null)}
      />
    </>
  );
}
