import React, {useState} from 'react';
import {Download, Share, X} from 'lucide-react';
import {usePWAInstall} from '../hooks/usePWAInstall';

interface Props {
  accentBg: string;
  accentText: string;
  surfaceBg: string;
  surfaceText: string;
  borderColor: string;
  onOpenWidgetGuide?: () => void;
}

export const PWAInstallButton: React.FC<Props> = ({
  accentBg,
  accentText,
  surfaceBg,
  surfaceText,
  borderColor,
  onOpenWidgetGuide,
}) => {
  const {isInstallable, isInstalled, isIOS, install} = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  const handleClick = async () => {
    if (isInstallable) {
      await install();
    } else if (isIOS) {
      setShowIOSGuide(true);
    } else if (onOpenWidgetGuide) {
      onOpenWidgetGuide();
    } else {
      setShowIOSGuide(true);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className="inline-flex h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-full px-4 text-xs font-semibold transition-transform duration-150 hover:opacity-92 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 sm:text-sm"
        style={{backgroundColor: accentBg, color: accentText}}
      >
        <Download className="h-3.5 w-3.5" aria-hidden="true" />
        <span>{isInstallable ? 'Install App' : isIOS ? 'Add to Home' : 'Home Widget'}</span>
      </button>

      {showIOSGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="ios-install-title"
          onClick={() => setShowIOSGuide(false)}
        >
          <div
            className="relative w-full max-w-sm rounded-3xl p-6 shadow-2xl"
            style={{
              backgroundColor: surfaceBg,
              color: surfaceText,
              border: `1px solid ${borderColor}`,
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              aria-label="Close instructions"
              className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-full opacity-70 transition-opacity hover:opacity-100"
            >
              <X className="h-4 w-4" />
            </button>
            <h3 id="ios-install-title" className="pr-8 font-display text-lg font-semibold">
              Add PixelCast to Home Screen
            </h3>
            <ol className="mt-4 space-y-3 text-sm leading-relaxed opacity-85">
              <li className="flex items-start gap-2.5">
                <span className="font-mono text-xs font-semibold opacity-60">1.</span>
                <span>
                  Tap the <strong className="inline-flex items-center gap-1"><Share className="h-3.5 w-3.5" /> Share</strong> button in your browser toolbar.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="font-mono text-xs font-semibold opacity-60">2.</span>
                <span>
                  Choose <strong>Add to Home Screen</strong> to install the live weather app and quick widget shortcuts.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="font-mono text-xs font-semibold opacity-60">3.</span>
                <span>
                  Open the <strong>Widget</strong> tab inside PixelCast anytime to copy your live standalone widget URL for iOS or desktop widget runners.
                </span>
              </li>
            </ol>
            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="mt-6 h-11 w-full rounded-xl text-sm font-semibold transition-opacity hover:opacity-90"
              style={{backgroundColor: accentBg, color: accentText}}
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
};
