import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import App from '@/src/App';

describe('App Root', () => {
  it('monta o app e renderiza a tela inicial', async () => {
    const { container } = render(<App />);
    expect(container).toBeDefined();
    // Initially shows "Verificando acesso..." or "Acesso da Equipe"
    expect(
      screen.queryByText(/Verificando acesso/i) ||
      screen.queryByText(/Acesso da Equipe/i) ||
      screen.queryByText(/Esfiha do Rubão/i)
    ).toBeTruthy();
  });
});
