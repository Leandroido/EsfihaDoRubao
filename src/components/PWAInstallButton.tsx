import { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { usePWAInstall } from '@/src/hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'header' | 'login';
}

/**
 * Botão de instalação do PWA para PC/Android e guia passo a passo para iOS Safari e outros navegadores.
 * Oculta automaticamente quando o aplicativo já está instalado (standalone).
 */
export function PWAInstallButton({ variant = 'header' }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) return null;

  const isLogin = variant === 'login';
  if (!isLogin && !isInstallable && !isIOS) return null;

  const handleClick = () => {
    if (isInstallable) {
      void install();
      return;
    }
    setShowGuide(true);
  };

  const buttonClass = isLogin
    ? 'inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-[#E6E2DC] bg-[#FAF9F6] px-4 py-2.5 text-sm font-semibold text-[#1E1916] transition-colors hover:bg-[#F0EEE8]'
    : 'inline-flex min-h-[38px] shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-[#E6E2DC] bg-white px-2.5 py-1 text-xs font-semibold text-[#1E1916] transition-colors hover:bg-[#F5F5F4] sm:min-h-[40px] sm:gap-1.5 sm:px-3 sm:py-1.5';

  const Icon = isIOS && !isInstallable ? Share : Download;

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        aria-label="Instalar aplicativo"
        className={buttonClass}
      >
        <Icon className={isLogin ? 'h-4 w-4 shrink-0' : 'h-3.5 w-3.5 shrink-0'} />
        {isLogin ? (
          <span>Instalar aplicativo</span>
        ) : (
          <>
            <span className="hidden sm:inline">Instalar app</span>
            <span className="sm:hidden">Instalar</span>
          </>
        )}
      </button>

      {showGuide && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-install-guide-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
        >
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 id="pwa-install-guide-title" className="text-base font-bold text-[#1E1916]">
                {isIOS ? 'Instalar no iPhone / iPad' : 'Como instalar o aplicativo'}
              </h2>
              <button
                type="button"
                aria-label="Fechar guia"
                onClick={() => setShowGuide(false)}
                className="flex h-10 w-10 items-center justify-center rounded-lg text-[#5C534E] hover:bg-[#F5F5F4]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {isIOS ? (
              <ol className="mt-3 space-y-2 text-sm text-[#44403C]">
                <li>1. Toque no botão <strong>Compartilhar</strong> na barra do Safari.</li>
                <li>2. Role para baixo e toque em <strong>Adicionar à Tela de Início</strong>.</li>
              </ol>
            ) : (
              <ol className="mt-3 space-y-2 text-sm text-[#44403C]">
                <li>1. Abra o menu do navegador (<strong>⋮</strong> ou <strong>⋯</strong>) ou clique no ícone de instalação na barra de endereços.</li>
                <li>2. Selecione <strong>Instalar Esfiha do Rubão</strong> ou <strong>Adicionar à tela inicial</strong>.</li>
              </ol>
            )}
            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-5 min-h-[44px] w-full rounded-xl bg-[#1E1916] py-2.5 text-sm font-semibold text-white"
            >
              Entendi
            </button>
          </div>
        </div>
      )}
    </>
  );
}
