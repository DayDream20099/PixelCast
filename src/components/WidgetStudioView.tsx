import React, {useState} from 'react';
import {Check, Copy, Download, ExternalLink, Monitor, Smartphone} from 'lucide-react';
import {usePWAInstall} from '../hooks/usePWAInstall';
import type {ScenePalette} from '../lib/palettes';
import type {TemperatureUnit, WeatherData, WidgetSize} from '../types/weather';
import {CompactWidget, MediumWidget} from './MiniWidgets';
import {PixelWeatherCard} from './PixelWeatherCard';

interface WidgetStudioViewProps {
  weather: WeatherData;
  selectedHour: number;
  onSelectHour: (h: number) => void;
  unit: TemperatureUnit;
  palette: ScenePalette;
  onLaunchStandalone: (size: WidgetSize) => void;
}

export const WidgetStudioView: React.FC<WidgetStudioViewProps> = ({
  weather,
  selectedHour,
  onSelectHour,
  unit,
  palette,
  onLaunchStandalone,
}) => {
  const [size, setSize] = useState<WidgetSize>('square');
  const [copied, setCopied] = useState(false);
  const [platform, setPlatform] = useState<'ios' | 'android' | 'desktop'>('ios');
  const [snapshotCanvas, setSnapshotCanvas] = useState<HTMLCanvasElement | null>(null);
  const {isInstallable, install} = usePWAInstall();

  const buildWidgetUrl = (widgetSize: WidgetSize) => {
    const url = new URL(window.location.href);
    url.search = '';
    url.searchParams.set('mode', 'widget');
    url.searchParams.set('size', widgetSize);
    url.searchParams.set('lat', weather.location.latitude.toFixed(4));
    url.searchParams.set('lon', weather.location.longitude.toFixed(4));
    url.searchParams.set('name', weather.location.name);
    url.searchParams.set('tz', weather.location.timezone);
    url.searchParams.set('unit', unit);
    return url.toString();
  };

  const widgetUrl = buildWidgetUrl(size);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(widgetUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const handleDownloadSnapshot = () => {
    if (!snapshotCanvas) return;
    const out = document.createElement('canvas');
    out.width = 640;
    out.height = 640;
    const ctx = out.getContext('2d');
    if (!ctx) return;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(snapshotCanvas, 0, 0, 640, 640);
    const link = document.createElement('a');
    link.download = `pixelcast-${weather.location.name.toLowerCase().replace(/\s+/g, '-')}.png`;
    link.href = out.toDataURL('image/png');
    link.click();
  };

  return (
    <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12 lg:gap-12">
      {/* Left: Live Home Screen Canvas Preview */}
      <section className="lg:col-span-6">
        <div className="mb-4 flex items-center justify-between gap-4">
          <h1
            className="font-display text-2xl font-semibold tracking-tight sm:text-3xl"
            style={{color: palette.backdropInk}}
          >
            Home screen widget
          </h1>
          <div
            className="inline-flex shrink-0 items-center rounded-xl p-1"
            style={{
              backgroundColor: palette.backdropSurface,
              border: `1px solid ${palette.backdropBorder}`,
            }}
            role="tablist"
            aria-label="Widget size"
          >
            {([
              {id: 'square', label: '4×4'},
              {id: 'medium', label: '4×2'},
              {id: 'compact', label: '2×2'},
            ] as const).map((item) => {
              const active = size === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSize(item.id)}
                  className="h-8 whitespace-nowrap rounded-lg px-3 font-mono text-xs font-medium transition-colors"
                  style={{
                    backgroundColor: active ? palette.backdropInk : 'transparent',
                    color: active ? palette.backdropSurface : palette.backdropMuted,
                  }}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Simulated device backdrop showing live updating widget */}
        <div
          className="flex min-h-[380px] flex-col items-center justify-center rounded-[32px] p-6 sm:min-h-[460px] sm:p-10"
          style={{
            backgroundColor: palette.backdropSurface,
            border: `1px solid ${palette.backdropBorder}`,
          }}
        >
          {size === 'square' && (
            <div className="w-full max-w-[360px]">
              <PixelWeatherCard
                weather={weather}
                selectedHour={selectedHour}
                onSelectHour={onSelectHour}
                unit={unit}
                compactChrome
                onCanvasReady={setSnapshotCanvas}
              />
            </div>
          )}
          {size === 'medium' && (
            <div className="w-full max-w-[420px]">
              <MediumWidget
                weather={weather}
                unit={unit}
                selectedHour={selectedHour}
                onClick={() => onLaunchStandalone('medium')}
              />
            </div>
          )}
          {size === 'compact' && (
            <div className="w-full max-w-[196px]">
              <CompactWidget
                weather={weather}
                unit={unit}
                selectedHour={selectedHour}
                onClick={() => onLaunchStandalone('compact')}
              />
            </div>
          )}

          {/* Subtle unboxed home-screen metadata line */}
          <p
            className="mt-6 text-center text-xs tabular-nums"
            style={{color: palette.backdropMuted}}
          >
            {weather.location.name} · Live auto-refresh every 10 min · Works offline
          </p>
        </div>

        {/* Direct Widget Actions */}
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => onLaunchStandalone(size)}
            className="inline-flex h-11 items-center gap-2 whitespace-nowrap rounded-xl px-5 text-sm font-semibold transition-opacity hover:opacity-92"
            style={{
              backgroundColor: palette.backdropInk,
              color: palette.backdropSurface,
            }}
          >
            <ExternalLink className="h-4 w-4" aria-hidden="true" />
            <span>Open Live Widget View</span>
          </button>

          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex h-11 items-center gap-2 whitespace-nowrap rounded-xl px-4 text-sm font-medium transition-opacity hover:opacity-85"
            style={{
              backgroundColor: palette.backdropSurface,
              color: palette.backdropInk,
              border: `1px solid ${palette.backdropBorder}`,
            }}
          >
            {copied ? <Check className="h-4 w-4" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
            <span>{copied ? 'Link Copied' : 'Copy Widget URL'}</span>
          </button>

          {size === 'square' && (
            <button
              type="button"
              onClick={handleDownloadSnapshot}
              className="inline-flex h-11 items-center gap-2 whitespace-nowrap rounded-xl px-4 text-sm font-medium transition-opacity hover:opacity-85"
              style={{
                backgroundColor: palette.backdropSurface,
                color: palette.backdropInk,
                border: `1px solid ${palette.backdropBorder}`,
              }}
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>Save PNG</span>
            </button>
          )}
        </div>
      </section>

      {/* Right: Real Home Screen Setup Guide */}
      <section className="lg:col-span-6 lg:pt-12">
        <p className="text-sm leading-relaxed" style={{color: palette.backdropMuted}}>
          Pin PixelCast directly to your phone or desktop for real-time weather updates in a clean, distraction-free frame. The standalone widget link automatically refreshes every 10 minutes and caches the latest forecast for offline viewing.
        </p>

        {/* Shareable URL display */}
        <div
          className="mt-5 flex items-center justify-between gap-3 rounded-xl px-4 py-3"
          style={{
            backgroundColor: palette.backdropSurface,
            border: `1px solid ${palette.backdropBorder}`,
          }}
        >
          <code
            className="min-w-0 truncate font-mono text-xs tabular-nums"
            style={{color: palette.backdropInk}}
          >
            {widgetUrl}
          </code>
          <button
            type="button"
            onClick={handleCopy}
            className="shrink-0 whitespace-nowrap text-xs font-semibold hover:underline"
            style={{color: palette.backdropInk}}
          >
            {copied ? 'Copied' : 'Copy'}
          </button>
        </div>

        {/* Platform Guide Selector */}
        <div
          className="mt-8 flex items-center gap-6 border-b"
          style={{borderColor: palette.backdropBorder}}
          role="tablist"
          aria-label="Device setup instructions"
        >
          {([
            {id: 'ios', label: 'iPhone & iPad', Icon: Smartphone},
            {id: 'android', label: 'Android', Icon: Smartphone},
            {id: 'desktop', label: 'Desktop', Icon: Monitor},
          ] as const).map((tab) => {
            const active = platform === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setPlatform(tab.id)}
                className="relative flex h-11 items-center gap-2 whitespace-nowrap text-sm font-medium transition-opacity"
                style={{
                  color: active ? palette.backdropInk : palette.backdropMuted,
                }}
              >
                <tab.Icon className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{tab.label}</span>
                {active && (
                  <span
                    className="absolute inset-x-0 bottom-0 h-[2px]"
                    style={{backgroundColor: palette.backdropInk}}
                  />
                )}
              </button>
            );
          })}
        </div>

        <div className="mt-6 space-y-5 text-sm leading-relaxed" style={{color: palette.backdropInk}}>
          {platform === 'ios' && (
            <>
              <div>
                <h3 className="font-display font-semibold">01. Add as a home screen app</h3>
                <p className="mt-1" style={{color: palette.backdropMuted}}>
                  In Safari, tap Share then choose Add to Home Screen. Launch it once to cache your location and offline pixel-art renderer.
                </p>
              </div>
              <div>
                <h3 className="font-display font-semibold">02. Long-press icon for quick widget launch</h3>
                <p className="mt-1" style={{color: palette.backdropMuted}}>
                  Hold the PixelCast home screen icon to jump straight into the Live Weather Widget or Compact Widget shortcut.
                </p>
              </div>
              <div>
                <h3 className="font-display font-semibold">03. Live always-on home screen tile</h3>
                <p className="mt-1" style={{color: palette.backdropMuted}}>
                  Copy the widget URL above and paste it into any web-frame widget app (such as Scriptable or Widgy web embed) sized 4×4, 4×2, or 2×2.
                </p>
              </div>
            </>
          )}

          {platform === 'android' && (
            <>
              <div>
                <h3 className="font-display font-semibold">01. Install PixelCast as a native PWA</h3>
                <p className="mt-1" style={{color: palette.backdropMuted}}>
                  Tap Install App below (or Chrome menu → Add to Home screen) so PixelCast runs full-screen with automatic background caching.
                </p>
                {isInstallable && (
                  <button
                    type="button"
                    onClick={install}
                    className="mt-3 inline-flex h-10 items-center gap-2 rounded-xl px-4 text-xs font-semibold"
                    style={{
                      backgroundColor: palette.backdropInk,
                      color: palette.backdropSurface,
                    }}
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    Install Now
                  </button>
                )}
              </div>
              <div>
                <h3 className="font-display font-semibold">02. Pin a widget shortcut</h3>
                <p className="mt-1" style={{color: palette.backdropMuted}}>
                  Long-press the installed PixelCast icon and drag Live Weather Widget or Compact Widget onto your home screen.
                </p>
              </div>
              <div>
                <h3 className="font-display font-semibold">03. Live web-widget embed</h3>
                <p className="mt-1" style={{color: palette.backdropMuted}}>
                  Paste the copied widget URL into a live web widget app (such as Hermit Lite Apps Widget or KWGT) for an always-visible real-time frame.
                </p>
              </div>
            </>
          )}

          {platform === 'desktop' && (
            <>
              <div>
                <h3 className="font-display font-semibold">01. Install as a standalone desktop window</h3>
                <p className="mt-1" style={{color: palette.backdropMuted}}>
                  Click Install in Chrome or Edge’s address bar to keep PixelCast floating on your desktop or second display without browser tabs.
                </p>
              </div>
              <div>
                <h3 className="font-display font-semibold">02. Open Live Widget mode</h3>
                <p className="mt-1" style={{color: palette.backdropMuted}}>
                  Use Open Live Widget View to display only the animated pixel card edge-to-edge. Resize the window to square, medium strip, or mini tile.
                </p>
              </div>
              <div>
                <h3 className="font-display font-semibold">03. Dock, taskbar, or live wallpaper</h3>
                <p className="mt-1" style={{color: palette.backdropMuted}}>
                  Embed the copied URL in macOS Übersicht, Windows Lively Wallpaper, or Raycast Web Views for real-time updates on your desktop.
                </p>
              </div>
            </>
          )}
        </div>
      </section>
    </div>
  );
};
