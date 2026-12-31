import { useEffect, type MutableRefObject } from 'react';
import { useRadioGroupNavigation } from '@/src/hooks/useRadioGroupNavigation';
import type { OrderChannel } from '@/src/types/order';
import { ORDER_CHANNEL_LABELS } from '@/src/utils/orderFormat';

const CHANNEL_META: Record<OrderChannel, { title: string; activeClassName: string; inactiveClassName: string }> = {
  loja: {
    title: 'Esfiha do Rubão',
    activeClassName: 'border-[#B73116] bg-[#FDF2EE] text-[#B73116] ring-1 ring-[#B73116]/25',
    inactiveClassName: 'border-[#E6E2DC] bg-white text-[#44403C] hover:bg-[#FAF9F6]',
  },
  '99': {
    title: '99Food / 99',
    activeClassName: 'border-[#CA8A04] bg-[#FEF9C3] text-[#854D0E] ring-1 ring-[#CA8A04]/30',
    inactiveClassName: 'border-[#E6E2DC] bg-white text-[#44403C] hover:bg-[#FAF9F6]',
  },
  ifood: {
    title: 'iFood',
    activeClassName: 'border-[#EA1D2C] bg-[#FEF2F2] text-[#B91C1C] ring-1 ring-[#EA1D2C]/25',
    inactiveClassName: 'border-[#E6E2DC] bg-white text-[#44403C] hover:bg-[#FAF9F6]',
  },
};

const CHANNELS: readonly OrderChannel[] = ['loja', '99', 'ifood'];

interface OrderChannelLogoProps {
  channel: OrderChannel;
  sizeClassName?: string;
}

/** Logo em formato redondo para Loja (Esfiha do Rubão), 99 e iFood. */
export function OrderChannelLogo({ channel, sizeClassName = 'h-9 w-9' }: OrderChannelLogoProps) {
  if (channel === 'loja') {
    return (
      <img
        src="/assets/aistudio/Logo_Esfiha_do_Rub_o_4981c361.jpg"
        alt=""
        aria-hidden="true"
        className={`${sizeClassName} shrink-0 rounded-full object-cover ring-1 ring-black/10`}
      />
    );
  }

  if (channel === '99') {
    return (
      <svg viewBox="0 0 40 40" aria-hidden="true" className={`${sizeClassName} shrink-0 rounded-full ring-1 ring-black/10`}>
        <circle cx="20" cy="20" r="20" fill="#FFCB05" />
        <text x="20" y="25.5" textAnchor="middle" fill="#1E1916" fontSize="16" fontWeight="900" fontFamily="ui-sans-serif, system-ui, sans-serif" letterSpacing="-0.8">
          99
        </text>
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 40 40" aria-hidden="true" className={`${sizeClassName} shrink-0 rounded-full ring-1 ring-black/10`}>
      <circle cx="20" cy="20" r="20" fill="#EA1D2C" />
      <text x="20" y="22.5" textAnchor="middle" fill="#FFFFFF" fontSize="10.5" fontWeight="800" fontFamily="ui-sans-serif, system-ui, sans-serif" letterSpacing="-0.3">
        iFood
      </text>
      <path d="M12.5 26.5c2.2 3.2 11.4 3.4 14.5-.3" fill="none" stroke="#FFFFFF" strokeWidth="2.1" strokeLinecap="round" />
      <path d="M24.6 25.8l2.6.2-.5 2.5" fill="none" stroke="#FFFFFF" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

interface OrderChannelPickerProps {
  value: OrderChannel;
  onChange: (channel: OrderChannel) => void;
  onShiftTabToSearch?: () => void;
  focusFirstRef?: MutableRefObject<(() => void) | null>;
}

/** Seletor horizontal com as 3 origens de pedido (Loja padrão, 99 e iFood) e navegação por setas. */
export function OrderChannelPicker({ value, onChange, onShiftTabToSearch, focusFirstRef }: OrderChannelPickerProps) {
  const { focusSelected, getItemProps } = useRadioGroupNavigation({
    options: CHANNELS,
    selectedValue: value,
    onSelect: onChange,
    onShiftTabOut: onShiftTabToSearch,
  });

  useEffect(() => {
    if (!focusFirstRef) return;
    focusFirstRef.current = focusSelected;
    return () => {
      if (focusFirstRef.current === focusSelected) focusFirstRef.current = null;
    };
  }, [focusFirstRef, focusSelected]);

  return (
    <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Origem do pedido">
      {CHANNELS.map((channel, index) => {
        const active = value === channel;
        const meta = CHANNEL_META[channel];
        return (
          <button
            key={channel}
            type="button"
            title={meta.title}
            {...getItemProps(channel, index)}
            onClick={() => onChange(channel)}
            className={`flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-xl border px-2 py-2 text-xs font-semibold transition-colors ${
              active ? meta.activeClassName : meta.inactiveClassName
            }`}
          >
            <OrderChannelLogo channel={channel} sizeClassName="h-9 w-9" />
            <span className="truncate leading-tight">{ORDER_CHANNEL_LABELS[channel]}</span>
          </button>
        );
      })}
    </div>
  );
}

/** Selo compacto com logo redondo para identificar pedidos 99/iFood na fila do dia. */
export function OrderChannelBadge({ channel }: { channel?: OrderChannel }) {
  if (!channel || channel === 'loja') return null;
  const label = ORDER_CHANNEL_LABELS[channel];
  const tone = channel === '99' ? 'bg-[#FEF9C3] text-[#854D0E]' : 'bg-[#FEF2F2] text-[#B91C1C]';

  return (
    <span className={`inline-flex items-center gap-1 rounded-full py-0.5 pl-0.5 pr-2 text-[11px] font-semibold ${tone}`}>
      <OrderChannelLogo channel={channel} sizeClassName="h-4 w-4" />
      <span>{label}</span>
    </span>
  );
}
