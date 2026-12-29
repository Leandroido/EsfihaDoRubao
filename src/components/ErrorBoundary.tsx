import { Component, type ErrorInfo, type ReactNode } from 'react';
import { recordErrorLog } from '@/src/services/errorLogService';

const CHUNK_RELOAD_KEY = 'esfiha-chunk-reload-attempted';

function isDynamicImportError(error: Error): boolean {
  const msg = error.message ?? '';
  return (
    msg.includes('Failed to fetch dynamically imported module')
    || msg.includes('Importing a module script failed')
    || msg.includes('Loading chunk')
  );
}

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  isChunkError: boolean;
}

/** Captura erros inesperados de renderização e recupera abas após atualização/oscilação de rede. */
export class ErrorBoundary extends Component<Props, State> {
  public state: State = { hasError: false, isChunkError: false };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, isChunkError: isDynamicImportError(error) };
  }

  public componentDidCatch(error: Error, info: ErrorInfo): void {
    if (isDynamicImportError(error) && typeof window !== 'undefined') {
      try {
        if (!window.sessionStorage.getItem(CHUNK_RELOAD_KEY)) {
          window.sessionStorage.setItem(CHUNK_RELOAD_KEY, '1');
          window.location.reload();
          return;
        }
        window.sessionStorage.removeItem(CHUNK_RELOAD_KEY);
      } catch {
        // Segue para a tela de erro caso sessionStorage esteja indisponível.
      }
    }
    recordErrorLog({
      source: 'interface',
      message: error.message || 'Erro inesperado de interface',
      details: info.componentStack ?? error.stack ?? '',
    });
    console.error('Erro de interface:', error, info);
  }

  public render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#FAF9F6] p-6">
          <div className="w-full max-w-md rounded-2xl border border-[#E6E2DC] bg-white p-8 text-center">
            <h1 className="text-xl font-bold text-[#1E1916]">
              {this.state.isChunkError ? 'Atualização disponível' : 'Algo deu errado'}
            </h1>
            <p className="mt-2 text-sm text-[#5C534E]">
              {this.state.isChunkError
                ? 'Não foi possível carregar esta tela porque o aplicativo foi atualizado ou a conexão oscilou. Recarregue para continuar.'
                : 'Ocorreu um erro inesperado ao exibir a tela. Recarregue o aplicativo para continuar.'}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-6 min-h-[44px] w-full rounded-xl bg-[#B73116] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#962610]"
            >
              Recarregar aplicativo
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
