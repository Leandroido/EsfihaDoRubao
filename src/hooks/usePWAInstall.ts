import { useEffect, useState } from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

let cachedPrompt: BeforeInstallPromptEvent | null = null;
const promptListeners = new Set<(prompt: BeforeInstallPromptEvent | null) => void>();

function notifyPromptListeners(prompt: BeforeInstallPromptEvent | null) {
  cachedPrompt = prompt;
  promptListeners.forEach((listener) => listener(prompt));
}

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (event: Event) => {
    event.preventDefault();
    notifyPromptListeners(event as BeforeInstallPromptEvent);
  });
  window.addEventListener('appinstalled', () => {
    notifyPromptListeners(null);
  });
}

function detectStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  const mediaMatch =
    typeof window.matchMedia === 'function'
      ? window.matchMedia('(display-mode: standalone)').matches
      : false;
  const iosStandalone = (window.navigator as unknown as { standalone?: boolean }).standalone === true;
  return mediaMatch || iosStandalone;
}

/**
 * Gerencia o evento nativo de instalação PWA e detecta modo standalone ou iOS Safari.
 */
export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(cachedPrompt);
  const [isInstalled, setIsInstalled] = useState(detectStandalone);
  const [isIOS, setIsIOS] = useState(false);

  useEffect(() => {
    setIsInstalled(detectStandalone());
    setIsIOS(/iphone|ipad|ipod/.test(window.navigator.userAgent.toLowerCase()));
    setDeferredPrompt(cachedPrompt);

    const listener = (prompt: BeforeInstallPromptEvent | null) => setDeferredPrompt(prompt);
    promptListeners.add(listener);

    const onInstalled = () => {
      setIsInstalled(true);
      notifyPromptListeners(null);
    };

    const mediaQuery =
      typeof window.matchMedia === 'function' ? window.matchMedia('(display-mode: standalone)') : null;
    const onDisplayModeChange = (event: MediaQueryListEvent) => {
      if (event.matches) setIsInstalled(true);
    };

    window.addEventListener('appinstalled', onInstalled);
    mediaQuery?.addEventListener?.('change', onDisplayModeChange);

    return () => {
      promptListeners.delete(listener);
      window.removeEventListener('appinstalled', onInstalled);
      mediaQuery?.removeEventListener?.('change', onDisplayModeChange);
    };
  }, []);

  const install = async (): Promise<boolean> => {
    const promptEvent = deferredPrompt ?? cachedPrompt;
    if (!promptEvent) return false;
    await promptEvent.prompt();
    const { outcome } = await promptEvent.userChoice;
    if (outcome === 'accepted') {
      setIsInstalled(true);
      notifyPromptListeners(null);
      return true;
    }
    return false;
  };

  return { isInstallable: deferredPrompt !== null, isInstalled, isIOS, install };
}
