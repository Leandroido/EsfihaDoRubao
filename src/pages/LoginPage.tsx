import { useState } from 'react';
import { getAuthErrorDiagnostic, mapAuthErrorMessage, signInWithGoogle } from '@/src/services/authService';
import { PWAInstallButton } from '@/src/components/PWAInstallButton';

/** Tela de login exclusiva para contas Google convidadas com identidade visual da logo. */
export function LoginPage() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errorDetails, setErrorDetails] = useState<string | null>(null);

  const handleGoogle = async () => {
    setLoading(true);
    setError(null);
    setErrorDetails(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      setError(mapAuthErrorMessage(err));
      setErrorDetails(getAuthErrorDiagnostic(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#FAF9F6] px-4 py-10">
      <div className="w-full max-w-sm overflow-hidden rounded-2xl border border-[#E6E2DC] bg-white shadow-sm">
        <div className="flex flex-col items-center bg-[#B73116] px-6 py-8 text-center">
          <img
            src="/assets/aistudio/Logo_Esfiha_do_Rub_o_4981c361.jpg"
            alt="Esfiha do Rubão — Desde 1982"
            className="h-36 w-36 rounded-2xl object-cover"
          />
        </div>

        <div className="h-1 bg-[#FFDE00]" aria-hidden="true" />

        <div className="p-6 sm:p-7">
          <h1 className="text-center text-lg font-bold tracking-tight text-[#1E1916]">
            Acesso da Equipe
          </h1>

          <button
            type="button"
            disabled={loading}
            onClick={() => void handleGoogle()}
            className="mt-6 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#B73116] px-4 text-sm font-bold text-white transition-colors hover:bg-[#962610] disabled:opacity-60"
          >
            {loading ? 'Conectando...' : 'Entrar com Google'}
          </button>

          {error && (
            <div role="alert" className="mt-4 space-y-1.5 rounded-xl bg-[#FDF2EE] px-3 py-2 text-[#962610]">
              <p className="text-center text-xs font-medium">{error}</p>
              {errorDetails && (
                <pre className="overflow-x-auto whitespace-pre-wrap break-all border-t border-[#F3D5C9] pt-1.5 font-mono text-[11px] leading-snug text-[#7A200E]">
                  {errorDetails}
                </pre>
              )}
            </div>
          )}

          <div className="mt-5 flex justify-center">
            <PWAInstallButton />
          </div>
        </div>
      </div>
    </main>
  );
}
