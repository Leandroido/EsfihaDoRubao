import { LogOut, ShieldAlert } from 'lucide-react';

interface UnauthorizedPageProps {
  email: string | null | undefined;
  onLogout: () => void;
}

/** Exibida quando uma conta Google autenticada não está na lista de convidados ativos. */
export function UnauthorizedPage({ email, onLogout }: UnauthorizedPageProps) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#FAF9F6] px-4 py-10">
      <div className="w-full max-w-md overflow-hidden rounded-2xl border border-[#E6E2DC] bg-white">
        <div className="flex flex-col items-center bg-[#B73116] px-6 py-6">
          <img
            src="/assets/aistudio/Logo_Esfiha_do_Rub_o_4981c361.jpg"
            alt="Esfiha do Rubão"
            className="h-24 w-24 rounded-xl object-cover"
          />
        </div>
        <div className="h-1 bg-[#FFDE00]" aria-hidden="true" />
        <div className="p-7 text-center">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-[#FDF2EE] text-[#B73116]">
            <ShieldAlert className="h-5 w-5" />
          </div>
          <h1 className="mt-4 text-lg font-bold text-[#1E1916]">Acesso não autorizado</h1>
          <p className="mt-2 text-sm text-[#5C534E]">
            A conta <strong className="text-[#1E1916]">{email ?? 'informada'}</strong> não está na lista de
            usuários convidados do Esfiha do Rubão. Solicite acesso ao administrador da loja.
          </p>
          <button
            type="button"
            onClick={onLogout}
            className="mt-6 inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#B73116] px-4 text-sm font-bold text-white transition-colors hover:bg-[#962610]"
          >
            <LogOut className="h-4 w-4" />
            Sair e trocar de conta
          </button>
        </div>
      </div>
    </main>
  );
}
