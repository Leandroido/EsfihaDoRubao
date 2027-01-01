import { DataBackupCard } from '@/src/components/DataBackupCard';
import { DocsLinksCard } from '@/src/components/DocsLinksCard';
import { ErrorLogCard } from '@/src/components/ErrorLogCard';
import { InvitedUsersTab } from '@/src/components/InvitedUsersTab';
import { OperationSettingsCard } from '@/src/components/OperationSettingsCard';
import { PixSettingsCard } from '@/src/components/PixSettingsCard';
import { ResetDayCard } from '@/src/components/ResetDayCard';
import type { InvitedUser, InvitedUserInput } from '@/src/types/auth';
import type { StoreSettings, StoreSettingsInput } from '@/src/types/settings';

interface SettingsPageProps {
  ownerId?: string;
  isAdmin: boolean;
  currentUserEmail?: string;
  storeSettings: StoreSettings | null;
  settingsLoading: boolean;
  settingsError: string | null;
  onSaveSettings: (input: StoreSettingsInput) => Promise<string | null>;
  users: InvitedUser[];
  usersLoading: boolean;
  usersError: string | null;
  onInvite: (input: InvitedUserInput) => Promise<string | null>;
  onToggleActive: (email: string, active: boolean) => Promise<void>;
  onRemove: (email: string) => Promise<void>;
}

/** Tela de configurações da loja: conta Pix Copia e Cola e gestão de usuários convidados (admin). */
export function SettingsPage(props: SettingsPageProps) {
  const pixKeyId = props.storeSettings?.updatedAt ?? (props.settingsLoading ? 'loading' : 'ready');

  return (
    <div className="mx-auto w-full max-w-4xl min-w-0 space-y-5 px-3 py-4 sm:px-6 sm:py-5">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-[#1E1916] sm:text-2xl">Configurações</h1>
      </div>

      <PixSettingsCard
        key={pixKeyId}
        settings={props.storeSettings}
        loading={props.settingsLoading}
        error={props.settingsError}
        canEdit={props.isAdmin}
        onSave={props.onSaveSettings}
      />

      <OperationSettingsCard
        key={`op-${pixKeyId}`}
        settings={props.storeSettings}
        loading={props.settingsLoading}
        error={props.settingsError}
        canEdit={props.isAdmin}
        onSave={props.onSaveSettings}
      />

      {props.isAdmin && (
        <InvitedUsersTab
          users={props.users}
          currentUserEmail={props.currentUserEmail}
          loading={props.usersLoading}
          error={props.usersError}
          onInvite={props.onInvite}
          onToggleActive={props.onToggleActive}
          onRemove={props.onRemove}
        />
      )}

      {props.isAdmin && props.ownerId && <DataBackupCard ownerId={props.ownerId} />}

      {props.isAdmin && (
        <ResetDayCard
          operationDate={
            props.storeSettings?.shiftStatus === 'open' && props.storeSettings.activeOperationDate
              ? props.storeSettings.activeOperationDate
              : undefined
          }
        />
      )}

      {props.isAdmin && <ErrorLogCard />}

      <DocsLinksCard />
    </div>
  );
}
