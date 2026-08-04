import { useState, useEffect } from 'react';
import { Download, X } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{
    outcome: 'accepted' | 'dismissed';
    platform: string;
  }>;
  prompt(): Promise<void>;
}

export function InstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [showPrompt, setShowPrompt] = useState(false);

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      // Check if user already dismissed it recently via storage
      let dismissed: string | null = null;
      try {
        dismissed = localStorage.getItem('oristep:installDismissed');
      } catch {
        // Safari Private Mode or storage access blocked — ignore
      }
      if (!dismissed) {
        setShowPrompt(true);
      }
    };

    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const handleInstall = async () => {
    if (!deferredPrompt) return;
    try {
      deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === 'accepted') {
        setShowPrompt(false);
        setDeferredPrompt(null);
      }
    } catch {
      // Install prompt failed or was dismissed unexpectedly — fail silently
      setShowPrompt(false);
      setDeferredPrompt(null);
    }
  };

  const handleDismiss = () => {
    setShowPrompt(false);
    try {
      localStorage.setItem('oristep:installDismissed', 'true');
    } catch {
      // Safari Private Mode or storage access blocked — ignore
    }
  };

  if (!showPrompt) return null;

  return (
    <div className="fixed bottom-24 left-1/2 -translate-x-1/2 w-[calc(100%-2rem)] max-w-[360px] bg-paper shadow-2xl rounded-2xl border border-crease-light z-[100] flex items-center p-4 gap-4 animate-in slide-in-from-bottom-10 fade-in duration-500 ease-out">
      <div className="w-12 h-12 bg-accent-soft rounded-xl flex items-center justify-center shrink-0">
        <Download className="text-accent w-6 h-6" />
      </div>
      <div className="flex-1">
        <h3 className="font-heading font-bold text-ink text-sm">Install Oristep</h3>
        <p className="text-xs text-ink-light font-medium">Add to home screen for offline access</p>
      </div>
      <div className="flex flex-col gap-2 shrink-0">
        <button
          onClick={handleInstall}
          className="bg-accent text-white text-xs font-bold px-4 py-1.5 rounded-full hover:bg-accent-dark transition-colors"
        >
          Install
        </button>
      </div>
      <button 
        onClick={handleDismiss} 
        className="absolute -top-2 -right-2 w-6 h-6 bg-paper shadow-sm border border-crease rounded-full flex items-center justify-center text-ink-light hover:text-ink transition-colors"
      >
        <X size={12} />
      </button>
    </div>
  );
}
