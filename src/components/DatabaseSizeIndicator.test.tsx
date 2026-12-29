import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { buildDatabaseSizeInfo } from '@/src/utils/databaseSizeCalculator';
import { DatabaseSizeIndicator } from './DatabaseSizeIndicator';

describe('DatabaseSizeIndicator', () => {
  it('exibe dados formatados de tamanho, cota e documentos quando disponíveis', () => {
    const timestamp = new Date('2026-12-29T14:30:00.000Z').getTime();
    const data = buildDatabaseSizeInfo(1024 * 1024 * 2.5, 42, timestamp, 1024);

    render(
      <DatabaseSizeIndicator
        data={data}
        loading={false}
        error={null}
        onRecalculate={vi.fn()}
      />,
    );

    expect(screen.getByText(/Armazenamento do Banco \(Firestore\)/i)).toBeInTheDocument();
    expect(screen.getByText(/Cache 12h/i)).toBeInTheDocument();
    expect(screen.getByText('2,50 MB')).toBeInTheDocument();
    expect(screen.getByText(/de 1024 MB \(cota gratuita Spark\)/i)).toBeInTheDocument();
    expect(screen.getByText(/42 registros salvos/i)).toBeInTheDocument();
    expect(screen.getByText(/Última medição:/i)).toBeInTheDocument();
  });

  it('exibe estado de carregamento e desabilita botão de recálculo', () => {
    render(
      <DatabaseSizeIndicator
        data={null}
        loading={true}
        error={null}
        onRecalculate={vi.fn()}
      />,
    );

    expect(screen.getByText('Calculando tamanho...')).toBeInTheDocument();
    const btn = screen.getByRole('button', { name: /Atualizar medição/i });
    expect(btn).toBeDisabled();
  });

  it('dispara callback onRecalculate ao clicar no botão Recalcular', async () => {
    const user = userEvent.setup();
    const onRecalculate = vi.fn();
    const data = buildDatabaseSizeInfo(1024, 1);

    render(
      <DatabaseSizeIndicator
        data={data}
        loading={false}
        error={null}
        onRecalculate={onRecalculate}
      />,
    );

    const btn = screen.getByRole('button', { name: /Atualizar medição/i });
    await user.click(btn);

    expect(onRecalculate).toHaveBeenCalledTimes(1);
  });

  it('exibe mensagem de erro quando informada', () => {
    render(
      <DatabaseSizeIndicator
        data={null}
        loading={false}
        error="Falha de conexão com o banco"
        onRecalculate={vi.fn()}
      />,
    );

    expect(screen.getByRole('alert')).toHaveTextContent('Falha de conexão com o banco');
  });
});
