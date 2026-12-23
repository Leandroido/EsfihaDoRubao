import { Component, type ErrorInfo, type ReactNode } from 'react';
import { recordErrorLog } from '@/src/services/errorLogService';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
}

/** Captura erros inesperados de renderização e oferece recarregamento limpo. */
export class ErrorBoundary extends Component<Props, State> {
  public state: State = { hasError: false };

  public static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  public componentDidCatch(error: Error, info: ErrorInfo): void {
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
            <h1 className="text-xl font-bold text-[#1E1916]">Algo deu errado</h1>
            <p className="mt-2 text-sm text-[#5C534E]">
              Ocorreu um erro inesperado ao exibir a tela. Recarregue o aplicativo para continuar.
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
