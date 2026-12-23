import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useAutoFocus } from './useAutoFocus';

function TestForm({ enabled = true }: { enabled?: boolean }) {
  const ref = useAutoFocus<HTMLInputElement>(enabled);
  return (
    <form>
      <input ref={ref} aria-label="Primeiro campo" />
      <input aria-label="Segundo campo" />
    </form>
  );
}

describe('useAutoFocus', () => {
  it('foca automaticamente o primeiro campo quando habilitado', () => {
    render(<TestForm enabled />);
    expect(document.activeElement).toBe(screen.getByLabelText('Primeiro campo'));
  });

  it('não move o foco quando desabilitado', () => {
    render(<TestForm enabled={false} />);
    expect(document.activeElement).not.toBe(screen.getByLabelText('Primeiro campo'));
  });
});
