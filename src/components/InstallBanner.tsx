import { useState } from "react";
import { Download, X, Smartphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { usePWAInstall } from "@/hooks/usePWAInstall";

export function InstallBanner() {
  const { isInstallable, isInstalled, install } = usePWAInstall();
  const [dismissed, setDismissed] = useState(false);
  const [isIOS] = useState(() => {
    const ua = navigator.userAgent;
    return /iPad|iPhone|iPod/.test(ua) && !(window as unknown as { MSStream: unknown }).MSStream;
  });
  const [isStandalone] = useState(
    () =>
      window.matchMedia("(display-mode: standalone)").matches ||
      (window.navigator as unknown as { standalone: boolean }).standalone
  );

  // Don't show if already installed, dismissed, or in standalone mode
  if (isInstalled || dismissed || isStandalone) return null;

  // Android/Chrome: use the native install prompt
  if (isInstallable) {
    return (
      <div className="fixed bottom-0 left-0 right-0 z-50 p-4 bg-primary text-primary-foreground shadow-lg border-t border-primary/20 animate-in slide-in-from-bottom duration-300">
        <div className="max-w-lg mx-auto flex items-center gap-3">
          <div className="flex-shrink-0 p-2 bg-primary-foreground/10 rounded-xl">
            <Download className="h-6 w-6" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="font-semibold text-sm">Install TimeTracker</p>
            <p className="text-xs opacity-80">
              Add to home screen for the full app experience
            </p>
          </div>
          <Button
            size="sm"
            variant="secondary"
            onClick={async () => {
              const accepted = await install();
              if (!accepted) setDismissed(true);
            }}
          >
            Install
          </Button>
          <button
            type="button"
            onClick={() => setDismissed(true)}
            className="p-1 opacity-60 hover:opacity-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
    );
  }

  // iOS: show manual instructions
  if (isIOS) {
    return (
      <div className="fixed bottom-0 left-0 right-0 z-50 p-4 bg-primary text-primary-foreground shadow-lg border-t border-primary/20 animate-in slide-in-from-bottom duration-300">
        <div className="max-w-lg mx-auto flex items-center gap-3">
          <div className="flex-shrink-0 p-2 bg-primary-foreground/10 rounded-xl">
            <Smartphone className="h-6 w-6" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="font-semibold text-sm">Install TimeTracker</p>
            <p className="text-xs opacity-80">
              Tap{" "}
              <span className="inline-flex items-center">
                <svg className="h-3.5 w-3.5 inline mx-0.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M4 12h16M12 4v16M8 8l4-4 4 4" />
                </svg>
                Share
              </span>
              {" → "}
              <strong>Add to Home Screen</strong>
            </p>
          </div>
          <button
            type="button"
            onClick={() => setDismissed(true)}
            className="p-1 opacity-60 hover:opacity-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
    );
  }

  return null;
}
