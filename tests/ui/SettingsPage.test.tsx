import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { BackupPayload } from '@/src/types/backup';
import { clearStoredDatabaseSize } from '@/src/utils/databaseSizeCalculator';

import { getLocalDateIso } from '@/src/utils/date';

const { exportMock, importMock, resetOperationalDayMock } = vi.hoisted(() => ({
  exportMock: vi.fn<() => Promise<BackupPayload>>(),
  importMock: vi.fn(),
  resetOperationalDayMock: vi.fn(),
}));

vi.mock('@/src/services/backupService', () => ({
  exportStoreBackup: () => exportMock(),
  importStoreBackup: (...args: unknown[]) => importMock(...args),
}));

vi.mock('@/src/services/orderResetService', () => ({
  resetOperationalDay: (...args: unknown[]) => resetOperationalDayMock(...args),
}));

import { SettingsPage } from '@/src/pages/SettingsPage';

const SAMPLE_PAYLOAD: BackupPayload = {
  format: 'esfiha-do-rubao-backup',
  version: 1,
  exportedAt: '2026-12-21T10:00:00.000Z',
  data: {
    measurementUnits: [{ id: 'un', code: 'un', name: 'Unidade' }],
    unitConversions: [],
    ingredients: [],
    packagingRules: [],
    products: [{ id: 'p1', name: 'Carne', category: 'esfiha_salgada', priceCents: 600 }],
    deliveryZones: [],
    customers: [],
    purchaseNotes: [],
    ingredientPriceHistory: [],
    orders: [],
    staffMembers: [],
    dailyStaff: [],
    storeSettings: null,
    invitedUsers: [],
  },
};

function renderSettingsPage(
  isAdmin = true,
  onSaveSettings = vi.fn(async () => null),
  storeOverrides: Partial<NonNullable<Parameters<typeof SettingsPage>[0]['storeSettings']>> = {},
) {
  return render(
    <SettingsPage
      ownerId="admin-1"
      isAdmin={isAdmin}
      currentUserEmail="admin@esfiha.com"
      storeSettings={{
        pixKey: '11999999999',
        pixMerchantName: 'Esfiha do Rubão',
        pixMerchantCity: 'São Paulo',
        queueResetGapMinutes: 15,
        updatedAt: '2026-12-21T10:00:00.000Z',
        updatedBy: 'admin@esfiha.com',
        ...storeOverrides,
      }}
      settingsLoading={false}
      settingsError={null}
      onSaveSettings={onSaveSettings}
      users={[]}
      usersLoading={false}
      usersError={null}
      onInvite={vi.fn(async () => null)}
      onToggleActive={vi.fn(async () => {})}
      onRemove={vi.fn(async () => {})}
    />,
  );
}


describe('SettingsPage', () => {
  const originalCreateObjectUrl = URL.createObjectURL;
  const originalRevokeObjectUrl = URL.revokeObjectURL;

  beforeEach(() => {
    vi.clearAllMocks();
    clearStoredDatabaseSize();
    exportMock.mockResolvedValue(SAMPLE_PAYLOAD);
    URL.createObjectURL = vi.fn(() => 'blob:mock-backup');
    URL.revokeObjectURL = vi.fn();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    URL.createObjectURL = originalCreateObjectUrl;
    URL.revokeObjectURL = originalRevokeObjectUrl;
  });

  it('exibe mostrador de armazenamento Firestore e exporta backup JSON via download do navegador', async () => {
    const user = userEvent.setup();
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    renderSettingsPage(true);

    expect(screen.getByText(/Armazenamento do Banco \(Firestore\)/i)).toBeInTheDocument();
    expect(screen.getByText(/Cache 12h/i)).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText(/2 registros salvos/i)).toBeInTheDocument();
      expect(screen.getByText(/de 1024 MB \(cota gratuita Spark\)/i)).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /Exportar dados/i }));

    await waitFor(() => {
      expect(URL.createObjectURL).toHaveBeenCalledTimes(1);
      expect(clickSpy).toHaveBeenCalledTimes(1);
      expect(screen.getByRole('status')).toHaveTextContent(/2 registros/i);
    });
  });

  it('exibe prévia ao selecionar JSON válido, importa coleções selecionadas e alerta em JSON inválido', async () => {
    const user = userEvent.setup();
    importMock.mockResolvedValue({ created: 2, updated: 0, skipped: 0, errors: [] });

    renderSettingsPage(true);
    await waitFor(() => expect(screen.getByText(/2 registros salvos/i)).toBeInTheDocument());

    const input = screen.getByLabelText(/Selecionar arquivo JSON/i);
    const validFile = new File([JSON.stringify(SAMPLE_PAYLOAD)], 'backup.json', { type: 'application/json' });
    Object.defineProperty(validFile, 'text', { value: async () => JSON.stringify(SAMPLE_PAYLOAD) });

    await user.upload(input, validFile);

    expect(await screen.findByText(/Prévia da importação/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Produtos/i)).toBeChecked();

    await user.click(screen.getByRole('button', { name: /Confirmar importação/i }));

    await waitFor(() => {
      expect(importMock).toHaveBeenCalledWith('admin-1', SAMPLE_PAYLOAD, ['measurementUnits', 'products']);
      expect(screen.getByRole('status')).toHaveTextContent(/2 criado\(s\)/i);
    });

    const invalidFile = new File(['nao-json'], 'bad.json', { type: 'application/json' });
    Object.defineProperty(invalidFile, 'text', { value: async () => 'nao-json' });

    await user.upload(input, invalidFile);

    expect(await screen.findByRole('alert')).toHaveTextContent(/ler o arquivo JSON/i);
  });

  it('abre o Manual do Usuário e o Mapa Técnico no modal e fecha corretamente', async () => {
    const user = userEvent.setup();
    renderSettingsPage(false);

    await user.click(screen.getByRole('button', { name: /Manual do Usuário/i }));
    expect(screen.getByRole('dialog', { name: /Manual do Usuário/i })).toBeInTheDocument();
    await user.click(screen.getAllByRole('button', { name: 'Fechar' })[0]);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Mapa Técnico/i }));
    expect(screen.getByRole('dialog', { name: /Mapa Técnico/i })).toBeInTheDocument();
  });

  it('oculta a limpeza do dia operacional para usuários não administradores', () => {
    renderSettingsPage(false);
    expect(screen.queryByRole('button', { name: /Zerar numeração e testes de hoje/i })).not.toBeInTheDocument();
  });

  it('confirma e executa zerar numeração e testes de hoje somente após confirmação no modal', async () => {
    const user = userEvent.setup();
    resetOperationalDayMock.mockResolvedValue({
      operationDate: getLocalDateIso(),
      deletedOrdersCount: 3,
      deletedStaffCount: 1,
    });

    renderSettingsPage(true);

    await user.click(screen.getByRole('button', { name: /Zerar numeração e testes de hoje/i }));
    const dialog = screen.getByRole('dialog', { name: /Confirmar zerar numeração e testes de hoje/i });
    expect(dialog).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(resetOperationalDayMock).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: /Zerar numeração e testes de hoje/i }));
    await user.click(screen.getByRole('button', { name: /Confirmar e zerar hoje/i }));

    await waitFor(() => {
      expect(resetOperationalDayMock).toHaveBeenCalledWith(getLocalDateIso());
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(screen.getByRole('status')).toHaveTextContent('Dia zerado. O próximo pedido será #1.');
    });
  });

  it('exibe alerta quando a limpeza do dia operacional falha', async () => {
    const user = userEvent.setup();
    resetOperationalDayMock.mockRejectedValue(new Error('permission-denied'));

    renderSettingsPage(true);

    await user.click(screen.getByRole('button', { name: /Zerar numeração e testes de hoje/i }));
    await user.click(screen.getByRole('button', { name: /Confirmar e zerar hoje/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/Não foi possível zerar o dia operacional/i);
  });

  it('permite que administrador configure o intervalo máximo entre pedidos para novo lote', async () => {
    const user = userEvent.setup();
    const onSaveSettings = vi.fn(async () => null);
    renderSettingsPage(true, onSaveSettings);

    const input = screen.getByLabelText(/Intervalo entre pedidos p\/ novo lote/i);
    expect(input).toBeInTheDocument();
    expect(input).toHaveValue(15);

    await user.clear(input);
    await user.type(input, '20');

    await user.click(screen.getByRole('button', { name: /Salvar tempos e endereço/i }));

    expect(onSaveSettings).toHaveBeenCalledWith(
      expect.objectContaining({
        queueResetGapMinutes: 20,
      }),
    );
    expect(await screen.findByRole('status')).toHaveTextContent(/Parâmetros de tempo e endereço salvos/i);
  });

  it('usa activeOperationDate do turno aberto ao confirmar zerar dia operacional', async () => {
    const user = userEvent.setup();
    resetOperationalDayMock.mockResolvedValue({
      operationDate: '2026-12-30',
      deletedOrdersCount: 2,
      deletedStaffCount: 1,
    });

    renderSettingsPage(true, vi.fn(async () => null), {
      shiftStatus: 'open',
      activeOperationDate: '2026-12-30',
    });

    await user.click(screen.getByRole('button', { name: /Zerar numeração e testes de hoje/i }));
    expect(screen.getByRole('dialog')).toHaveTextContent('2026-12-30');
    await user.click(screen.getByRole('button', { name: /Confirmar e zerar hoje/i }));

    await waitFor(() => {
      expect(resetOperationalDayMock).toHaveBeenCalledWith('2026-12-30');
    });
  });
});

