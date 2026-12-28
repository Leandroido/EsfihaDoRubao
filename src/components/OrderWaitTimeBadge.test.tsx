import { render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { OrderWaitTimeBadge } from './OrderWaitTimeBadge';

describe('OrderWaitTimeBadge', () => {
  const fakeNow = new Date('2026-12-28T15:00:00Z').getTime();

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(fakeNow);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('renderiza mostrador verde quando o tempo é de até 30 minutos', () => {
    render(<OrderWaitTimeBadge createdAt="2026-12-28T14:40:00Z" status="em_preparo" />);
    const badge = screen.getByLabelText(/Tempo de espera: 20 min/i);
    expect(badge).toBeInTheDocument();
    expect(badge).toHaveClass('border-emerald-500', 'bg-emerald-500', 'text-white');
    expect(badge).toHaveAttribute('title', 'Tempo de espera: 20 min (dentro do prazo)');
  });

  it('renderiza mostrador amarelo quando o tempo passa de 30 minutos', () => {
    render(<OrderWaitTimeBadge createdAt="2026-12-28T14:15:00Z" status="em_preparo" />);
    const badge = screen.getByLabelText(/Tempo de espera: 45 min/i);
    expect(badge).toBeInTheDocument();
    expect(badge).toHaveClass('border-amber-500', 'bg-amber-500', 'text-white');
    expect(badge).toHaveAttribute('title', 'Tempo de espera: 45 min (mais de 30 min)');
  });

  it('renderiza mostrador vermelho quando o tempo passa de 1 hora', () => {
    render(<OrderWaitTimeBadge createdAt="2026-12-28T13:50:00Z" status="saiu_para_entrega" />);
    const badge = screen.getByLabelText(/Tempo de espera: 1h 10min/i);
    expect(badge).toBeInTheDocument();
    expect(badge).toHaveClass('border-red-500', 'bg-red-500', 'text-white');
    expect(badge).toHaveAttribute('title', 'Tempo de espera: 1h 10min (mais de 1h)');
  });

  it('não renderiza nada para pedido cancelado', () => {
    const { container } = render(<OrderWaitTimeBadge createdAt="2026-12-28T14:40:00Z" status="cancelado" />);
    expect(container).toBeEmptyDOMElement();
  });

  it('renderiza mostrador neutro para pedido concluído', () => {
    render(
      <OrderWaitTimeBadge
        createdAt="2026-12-28T14:00:00Z"
        status="concluido"
        updatedAt="2026-12-28T14:28:00Z"
      />,
    );
    const badge = screen.getByLabelText(/Tempo de espera: 28 min/i);
    expect(badge).toBeInTheDocument();
    expect(badge).toHaveClass('bg-stone-200', 'text-stone-700');
  });

  it('renderiza diretamente com a prop waitTime fornecida', () => {
    render(
      <OrderWaitTimeBadge
        waitTime={{
          elapsedMinutes: 12,
          formattedText: '12 min',
          urgency: 'green',
          isFinished: false,
        }}
      />,
    );
    const badge = screen.getByLabelText(/Tempo de espera: 12 min/i);
    expect(badge).toBeInTheDocument();
    expect(badge).toHaveClass('border-emerald-500');
  });
});
