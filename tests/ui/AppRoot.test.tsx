import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const {
  subscribeAuthStateMock,
  signInWithGoogleMock,
  signOutUserMock,
  checkUserAccessMock,
} = vi.hoisted(() => ({
  subscribeAuthStateMock: vi.fn(),
  signInWithGoogleMock: vi.fn(),
  signOutUserMock: vi.fn(),
  checkUserAccessMock: vi.fn(),
}));

vi.mock('@/src/services/firebaseConfig', () => ({
  testConnection: vi.fn(async () => true),
}));

vi.mock('@/src/services/authService', () => ({
  subscribeAuthState: (cb: (user: unknown) => void) => subscribeAuthStateMock(cb),
  signInWithGoogle: () => signInWithGoogleMock(),
  signOutUser: () => signOutUserMock(),
  mapAuthErrorMessage: () => 'Erro ao entrar.',
  getAuthErrorDiagnostic: () => 'auth-error',
}));

vi.mock('@/src/services/invitedUsersService', () => ({
  checkUserAccess: (...args: unknown[]) => checkUserAccessMock(...args),
  subscribeInvitedUsers: vi.fn(() => vi.fn()),
  inviteUser: vi.fn(),
  toggleInvitedUserActive: vi.fn(),
  removeInvitedUser: vi.fn(),
}));

vi.mock('@/src/services/productService', () => ({
  subscribeProducts: vi.fn((_ownerId: string, onData: (items: unknown[]) => void) => {
    onData([]);
    return vi.fn();
  }),
  createProduct: vi.fn(),
  updateProduct: vi.fn(),
  toggleProductActive: vi.fn(),
  toggleProductUnavailable: vi.fn(),
  assignMissingProductCodes: vi.fn(),
  recodeProductsByCategory: vi.fn(),
}));

vi.mock('@/src/services/deliveryZoneService', () => ({
  subscribeDeliveryZones: vi.fn((_ownerId: string, onData: (items: unknown[]) => void) => {
    onData([]);
    return vi.fn();
  }),
  createDeliveryZone: vi.fn(),
  updateDeliveryZone: vi.fn(),
  toggleDeliveryZoneActive: vi.fn(),
  deleteDeliveryZone: vi.fn(),
}));

vi.mock('@/src/services/ingredientService', () => ({
  subscribeIngredients: vi.fn((onData: (items: unknown[]) => void) => {
    onData([]);
    return vi.fn();
  }),
  createIngredient: vi.fn(),
  updateIngredient: vi.fn(),
  toggleIngredientActive: vi.fn(),
}));

vi.mock('@/src/services/packagingRuleService', () => ({
  subscribePackagingRules: vi.fn((onData: (items: unknown[]) => void) => {
    onData([]);
    return vi.fn();
  }),
  createPackagingRule: vi.fn(),
  updatePackagingRule: vi.fn(),
  togglePackagingRuleActive: vi.fn(),
  deletePackagingRule: vi.fn(),
}));

vi.mock('@/src/services/storeSettingsService', () => ({
  subscribeStoreSettings: vi.fn((onData: (data: null) => void) => {
    onData(null);
    return vi.fn();
  }),
  saveStoreSettings: vi.fn(),
}));

vi.mock('@/src/services/orderService', () => ({
  createOrder: vi.fn(),
  updateOrder: vi.fn(),
  findLatestOrderByPhone: vi.fn(async () => null),
}));

vi.mock('@/src/services/customerService', () => ({
  lookupCustomerByPhone: vi.fn(async () => null),
  getCustomerRecordByPhone: vi.fn(async () => null),
  upsertCustomerFromOrder: vi.fn(async () => {}),
}));

import App from '@/src/App';

describe('App Root — Fluxo de Acesso', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    signInWithGoogleMock.mockResolvedValue(undefined);
    signOutUserMock.mockResolvedValue(undefined);
  });

  it('estado deslogado: exibe LoginPage e aciona login Google', async () => {
    const user = userEvent.setup();
    subscribeAuthStateMock.mockImplementation((cb: (user: null) => void) => {
      cb(null);
      return vi.fn();
    });

    render(<App />);

    expect(await screen.findByRole('heading', { name: /Acesso da Equipe/i })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Entrar com Google/i }));
    expect(signInWithGoogleMock).toHaveBeenCalledTimes(1);
  });

  it('estado logado sem convite: exibe UnauthorizedPage e permite sair', async () => {
    const user = userEvent.setup();
    subscribeAuthStateMock.mockImplementation((cb: (user: unknown) => void) => {
      cb({
        uid: 'u-unauth',
        email: 'intruso@gmail.com',
        displayName: 'Intruso',
        emailVerified: true,
      });
      return vi.fn();
    });
    checkUserAccessMock.mockResolvedValue({ authorized: false, isAdmin: false, role: null });

    render(<App />);

    expect(await screen.findByRole('heading', { name: /Acesso não autorizado/i })).toBeInTheDocument();
    expect(screen.getByText('intruso@gmail.com')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Sair e trocar de conta/i }));
    expect(signOutUserMock).toHaveBeenCalledTimes(1);
  });

  it('estado convidado ativo: libera acesso ao painel principal', async () => {
    subscribeAuthStateMock.mockImplementation((cb: (user: unknown) => void) => {
      cb({
        uid: 'u-staff',
        email: 'equipe@gmail.com',
        displayName: 'Atendente',
        emailVerified: true,
      });
      return vi.fn();
    });
    checkUserAccessMock.mockResolvedValue({ authorized: true, isAdmin: false, role: 'atendente' });

    render(<App />);

    expect(await screen.findByRole('navigation', { name: /Navegação principal/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Novo Pedido' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Sair da conta/i })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: /Acesso da Equipe/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: /Acesso não autorizado/i })).not.toBeInTheDocument();
  });
});
