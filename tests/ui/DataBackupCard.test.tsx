import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DataBackupCard } from '@/src/components/DataBackupCard';
import type { BackupPayload } from '@/src/types/backup';
import { clearStoredDatabaseSize } from '@/src/utils/databaseSizeCalculator';

const exportMock = vi.fn<() => Promise<BackupPayload>>();
const importMock = vi.fn();
const downloadMock = vi.fn();

vi.mock('@/src/services/backupService', () => ({
  exportStoreBackup: () => exportMock(),
  importStoreBackup: (...args: unknown[]) => importMock(...args),
}));

vi.mock('@/src/utils/backupSerializer', async () => {
  const actual = await vi.importActual<typeof import('@/src/utils/backupSerializer')>('@/src/utils/backupSerializer');
  return {
    ...actual,
    triggerJsonDownload: (...args: unknown[]) => downloadMock(...args),
  };
});

const SAMPLE_PAYLOAD: BackupPayload = {
  format: 'esfiha-do-rubao-backup',
  version: 1,
  exportedAt: '2026-12-21T10:00:00.000Z',
  data: {
    measurementUnits: [{ id: 'un', code: 'un', name: 'Unidade' }],
    unitConversions: [],
    ingredients: [],
    products: [{ id: 'p1', name: 'Carne', category: 'esfiha_salgada', priceCents: 600 }],
    deliveryZones: [],
    customers: [],
    purchaseNotes: [],
    ingredientPriceHistory: [],
    orders: [],
    expenseTypes: [],
    dailyExpenses: [],
    storeSettings: null,
    invitedUsers: [],
  },
};

describe('DataBackupCard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    clearStoredDatabaseSize();
    exportMock.mockResolvedValue(SAMPLE_PAYLOAD);
  });

  it('exibe o mostrador de tamanho do banco em MB e uso de cota', async () => {
    render(<DataBackupCard ownerId="admin-1" />);

    expect(screen.getByText(/Armazenamento do Banco \(Firestore\)/i)).toBeInTheDocument();
    expect(screen.getByText(/Cache 12h/i)).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText(/2 registros salvos/i)).toBeInTheDocument();
      expect(screen.getByText(/de 1024 MB \(cota gratuita Spark\)/i)).toBeInTheDocument();
    });
  });

  it('exporta backup JSON e exibe mensagem com total de registros', async () => {
    const user = userEvent.setup();

    render(<DataBackupCard ownerId="admin-1" />);
    await user.click(screen.getByRole('button', { name: /Exportar dados/i }));

    await waitFor(() => {
      expect(downloadMock).toHaveBeenCalledTimes(1);
      expect(screen.getByRole('status')).toHaveTextContent(/2 registros/i);
    });
  });

  it('exibe prévia ao selecionar JSON válido e chama importStoreBackup ao confirmar', async () => {
    const user = userEvent.setup();
    importMock.mockResolvedValue({ created: 2, updated: 0, skipped: 0, errors: [] });

    render(<DataBackupCard ownerId="admin-1" />);
    const input = screen.getByLabelText(/Selecionar arquivo JSON/i);
    const file = new File([JSON.stringify(SAMPLE_PAYLOAD)], 'backup.json', { type: 'application/json' });
    Object.defineProperty(file, 'text', { value: async () => JSON.stringify(SAMPLE_PAYLOAD) });

    await user.upload(input, file);

    expect(await screen.findByText(/Prévia da importação/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Produtos/i)).toBeChecked();

    await user.click(screen.getByRole('button', { name: /Confirmar importação/i }));

    await waitFor(() => {
      expect(importMock).toHaveBeenCalledWith('admin-1', SAMPLE_PAYLOAD, ['measurementUnits', 'products']);
      expect(screen.getByRole('status')).toHaveTextContent(/2 criado\(s\)/i);
    });
  });

  it('mostra alerta quando o arquivo JSON é inválido', async () => {
    const user = userEvent.setup();
    render(<DataBackupCard ownerId="admin-1" />);
    const input = screen.getByLabelText(/Selecionar arquivo JSON/i);
    const file = new File(['nao-json'], 'bad.json', { type: 'application/json' });
    Object.defineProperty(file, 'text', { value: async () => 'nao-json' });

    await user.upload(input, file);

    expect(await screen.findByRole('alert')).toHaveTextContent(/ler o arquivo JSON/i);
  });
});
