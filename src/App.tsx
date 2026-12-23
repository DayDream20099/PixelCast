import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  CloudSun,
  Compass,
  LayoutGrid,
  Loader2,
  Maximize2,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
} from 'lucide-react';
import {LocationsView} from './components/LocationsView';
import {CompactWidget, MediumWidget} from './components/MiniWidgets';
import {OfflineIndicator} from './components/OfflineIndicator';
import {PixelWeatherCard} from './components/PixelWeatherCard';
import {PWAInstallButton} from './components/PWAInstallButton';
import {TimelineIcon} from './components/TimelineIcon';
import {WidgetStudioView} from './components/WidgetStudioView';
import {SCENE_PALETTES} from './lib/palettes';
import {
  convertTemp,
  DEFAULT_LOCATION,
  fetchWeather,
  formatHourShort,
  getCachedWeather,
} from './lib/weatherService';
import type {
  AppTab,
  SavedLocation,
  TemperatureUnit,
  WeatherData,
  WidgetSize,
} from './types/weather';

const STORAGE_LOCS = 'pixelcast_saved_locations_v2';
const STORAGE_ACTIVE = 'pixelcast_active_location_v2';
const STORAGE_UNIT = 'pixelcast_temp_unit_v1';
const REFRESH_INTERVAL_MS = 10 * 60 * 1000; // 10 minutes real-time refresh

function loadInitialLocations(): SavedLocation[] {
  try {
    const raw = localStorage.getItem(STORAGE_LOCS);
    if (!raw) return [DEFAULT_LOCATION];
    const parsed = JSON.parse(raw) as SavedLocation[];
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : [DEFAULT_LOCATION];
  } catch {
    return [DEFAULT_LOCATION];
  }
}

function loadInitialUnit(): TemperatureUnit {
  try {
    const raw = localStorage.getItem(STORAGE_UNIT);
    return raw === 'F' ? 'F' : 'C';
  } catch {
    return 'C';
  }
}

function parseUrlParams(): {
  isWidgetMode: boolean;
  widgetSize: WidgetSize;
  overrideLocation: SavedLocation | null;
  overrideUnit: TemperatureUnit | null;
} {
  const params = new URLSearchParams(window.location.search);
  const mode = params.get('mode');
  const sizeParam = params.get('size');
  const widgetSize: WidgetSize =
    sizeParam === 'medium' || sizeParam === 'compact' ? sizeParam : 'square';

  const latStr = params.get('lat');
  const lonStr = params.get('lon');
  let overrideLocation: SavedLocation | null = null;
  if (latStr && lonStr) {
    const lat = parseFloat(latStr);
    const lon = parseFloat(lonStr);
    if (!Number.isNaN(lat) && !Number.isNaN(lon)) {
      const name = params.get('name') || 'Live Location';
      overrideLocation = {
        id: `url-${lat.toFixed(2)}-${lon.toFixed(2)}`,
        name,
        country: '',
        latitude: lat,
        longitude: lon,
        timezone: params.get('tz') || 'auto',
      };
    }
  }

  const unitParam = params.get('unit');
  const overrideUnit: TemperatureUnit | null =
    unitParam === 'F' || unitParam === 'C' ? unitParam : null;

  return {
    isWidgetMode: mode === 'widget',
    widgetSize,
    overrideLocation,
    overrideUnit,
  };
}

function formatUpdatedAgo(epochMs: number): string {
  const mins = Math.floor((Date.now() - epochMs) / 60000);
  if (mins <= 0) return 'Just now';
  if (mins === 1) return '1 min ago';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  return `${hrs}h ago`;
}

export default function App() {
  const initialParams = useMemo(() => parseUrlParams(), []);

  const [isWidgetMode, setIsWidgetMode] = useState(initialParams.isWidgetMode);
  const [standaloneSize, setStandaloneSize] = useState<WidgetSize>(initialParams.widgetSize);
  const [activeTab, setActiveTab] = useState<AppTab>('forecast');

  const [savedLocations, setSavedLocations] = useState<SavedLocation[]>(() => {
    const list = loadInitialLocations();
    if (initialParams.overrideLocation && !list.some((l) => l.id === initialParams.overrideLocation!.id)) {
      return [initialParams.overrideLocation, ...list];
    }
    return list;
  });

  const [activeLocationId, setActiveLocationId] = useState<string>(() => {
    if (initialParams.overrideLocation) return initialParams.overrideLocation.id;
    try {
      const id = localStorage.getItem(STORAGE_ACTIVE);
      if (id && savedLocations.some((l) => l.id === id)) return id;
    } catch {
      // ignore
    }
    return DEFAULT_LOCATION.id;
  });

  const [unit, setUnit] = useState<TemperatureUnit>(
    () => initialParams.overrideUnit ?? loadInitialUnit()
  );

  const [weatherById, setWeatherById] = useState<Record<string, WeatherData | undefined>>(() => {
    const initial: Record<string, WeatherData | undefined> = {};
    for (const loc of savedLocations) {
      const cached = getCachedWeather(loc.id);
      if (cached) initial[loc.id] = cached;
    }
    return initial;
  });

  const [selectedHour, setSelectedHour] = useState<number>(new Date().getHours());
  const [hasUserScrubbed, setHasUserScrubbed] = useState(false);
  const [isPlayingDay, setIsPlayingDay] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [, setTick] = useState(0);

  const activeLocation = useMemo(
    () => savedLocations.find((l) => l.id === activeLocationId) ?? savedLocations[0] ?? DEFAULT_LOCATION,
    [savedLocations, activeLocationId]
  );

  const activeWeather = weatherById[activeLocation.id];
  const activeHourPoint = activeWeather?.hourly[selectedHour] ?? activeWeather?.hourly[0];
  const palette = SCENE_PALETTES[activeHourPoint?.mood ?? 'mist'];

  // Persist user preferences in localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_LOCS, JSON.stringify(savedLocations));
    } catch {
      // ignore
    }
  }, [savedLocations]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_ACTIVE, activeLocationId);
    } catch {
      // ignore
    }
  }, [activeLocationId]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_UNIT, unit);
    } catch {
      // ignore
    }
  }, [unit]);

  // Sync outer page background + theme-color meta with active hour's palette
  useEffect(() => {
    document.body.style.backgroundColor = palette.backdrop;
    document.body.style.color = palette.backdropInk;
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', palette.skyTop);
    }
  }, [palette]);

  // Load live real-time weather
  const loadLocationWeather = useCallback(
    async (loc: SavedLocation, opts?: {silent?: boolean; snapToLiveHour?: boolean}) => {
      const silent = opts?.silent ?? false;
      if (silent) {
        setIsRefreshing(true);
      } else if (!weatherById[loc.id]) {
        setIsLoading(true);
      } else {
        setIsRefreshing(true);
      }
      setError(null);

      try {
        const data = await fetchWeather(loc);
        setWeatherById((prev) => ({...prev, [loc.id]: data}));
        if (opts?.snapToLiveHour || (!hasUserScrubbed && loc.id === activeLocationId)) {
          setSelectedHour(data.currentHour);
        }
      } catch {
        setError('Unable to reach live weather service. Check your connection and try again.');
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [activeLocationId, hasUserScrubbed, weatherById]
  );

  // Initial fetch for active location
  const lastFetchedLocRef = useRef<string | null>(null);
  useEffect(() => {
    if (lastFetchedLocRef.current !== activeLocation.id) {
      lastFetchedLocRef.current = activeLocation.id;
      loadLocationWeather(activeLocation, {snapToLiveHour: true});
    }
  }, [activeLocation, loadLocationWeather]);

  // Pre-fetch background forecasts for other saved locations when opening Locations tab
  useEffect(() => {
    if (activeTab !== 'locations') return;
    savedLocations.forEach((loc) => {
      const existing = weatherById[loc.id];
      const stale = !existing || Date.now() - existing.fetchedAt > REFRESH_INTERVAL_MS;
      if (stale) {
        fetchWeather(loc)
          .then((data) => {
            setWeatherById((prev) => ({...prev, [loc.id]: data}));
          })
          .catch(() => {
            // silent fallback for secondary tiles
          });
      }
    });
  }, [activeTab, savedLocations, weatherById]);

  // Auto-refresh active location every 10 minutes + when tab regains focus
  useEffect(() => {
    const interval = window.setInterval(() => {
      loadLocationWeather(activeLocation, {silent: true, snapToLiveHour: !hasUserScrubbed});
    }, REFRESH_INTERVAL_MS);

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        const cur = weatherById[activeLocation.id];
        if (!cur || Date.now() - cur.fetchedAt > REFRESH_INTERVAL_MS) {
          loadLocationWeather(activeLocation, {silent: true, snapToLiveHour: !hasUserScrubbed});
        }
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    const labelTick = window.setInterval(() => setTick((t) => t + 1), 60000);

    return () => {
      window.clearInterval(interval);
      window.clearInterval(labelTick);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [activeLocation, hasUserScrubbed, loadLocationWeather, weatherById]);

  // Play Day animation loop (cycles smoothly across hours 0..23 so users can watch the entire day)
  useEffect(() => {
    if (!isPlayingDay) return;
    const id = window.setInterval(() => {
      setSelectedHour((prev) => (prev + 1) % 24);
    }, 1550);
    return () => window.clearInterval(id);
  }, [isPlayingDay]);

  const handleSelectHour = (h: number) => {
    setIsPlayingDay(false);
    setHasUserScrubbed(true);
    setSelectedHour(h);
  };

  const handleSnapLive = () => {
    setIsPlayingDay(false);
    setHasUserScrubbed(false);
    if (activeWeather) {
      setSelectedHour(activeWeather.currentHour);
    }
  };

  const handleAddLocation = (loc: SavedLocation) => {
    setSavedLocations((prev) => {
      if (prev.some((l) => l.id === loc.id)) return prev;
      return [loc, ...prev];
    });
  };

  const handleRemoveLocation = (id: string) => {
    setSavedLocations((prev) => {
      const next = prev.filter((l) => l.id !== id);
      if (next.length === 0) return [DEFAULT_LOCATION];
      if (activeLocationId === id) {
        setActiveLocationId(next[0].id);
      }
      return next;
    });
  };

  const handleSelectLocation = (loc: SavedLocation) => {
    setIsPlayingDay(false);
    setHasUserScrubbed(false);
    setActiveLocationId(loc.id);
    setActiveTab('forecast');
  };

  const handleLaunchStandalone = (size: WidgetSize) => {
    setStandaloneSize(size);
    setIsWidgetMode(true);
    const url = new URL(window.location.href);
    url.searchParams.set('mode', 'widget');
    url.searchParams.set('size', size);
    window.history.replaceState({}, '', url.toString());
  };

  const handleExitStandalone = () => {
    setIsWidgetMode(false);
    const url = new URL(window.location.href);
    url.searchParams.delete('mode');
    url.searchParams.delete('size');
    window.history.replaceState({}, '', url.toString());
  };

  // --- STANDALONE HOME SCREEN WIDGET MODE ---
  if (isWidgetMode) {
    return (
      <div
        className="relative flex min-h-screen w-full items-center justify-center p-4 transition-colors duration-500"
        style={{backgroundColor: palette.backdrop}}
      >
        {activeWeather ? (
          <>
            {standaloneSize === 'square' && (
              <div className="w-full max-w-[440px]">
                <PixelWeatherCard
                  weather={activeWeather}
                  selectedHour={selectedHour}
                  onSelectHour={handleSelectHour}
                  unit={unit}
                />
              </div>
            )}
            {standaloneSize === 'medium' && (
              <div className="w-full max-w-[480px]">
                <MediumWidget
                  weather={activeWeather}
                  unit={unit}
                  selectedHour={selectedHour}
                  onClick={handleExitStandalone}
                />
              </div>
            )}
            {standaloneSize === 'compact' && (
              <div className="w-full max-w-[230px]">
                <CompactWidget
                  weather={activeWeather}
                  unit={unit}
                  selectedHour={selectedHour}
                  onClick={handleExitStandalone}
                />
              </div>
            )}
          </>
        ) : (
          <div className="flex flex-col items-center gap-3 text-sm" style={{color: palette.backdropMuted}}>
            <Loader2 className="h-6 w-6 animate-spin" aria-hidden="true" />
            <span>Loading live forecast…</span>
          </div>
        )}

        {/* Discreet corner action to return to full app */}
        <button
          type="button"
          onClick={handleExitStandalone}
          aria-label="Open full weather app"
          title="Open full app"
          className="fixed right-4 top-4 flex h-10 w-10 items-center justify-center rounded-full opacity-50 transition-opacity hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2"
          style={{
            backgroundColor: palette.backdropSurface,
            color: palette.backdropInk,
            border: `1px solid ${palette.backdropBorder}`,
          }}
        >
          <Maximize2 className="h-4 w-4" aria-hidden="true" />
        </button>

        <OfflineIndicator />
      </div>
    );
  }

  // Daily range helper for 7-day forecast visual bars
  const weekMin = activeWeather ? Math.min(...activeWeather.daily.map((d) => d.tempMinC)) : 0;
  const weekMax = activeWeather ? Math.max(...activeWeather.daily.map((d) => d.tempMaxC)) : 20;
  const weekSpan = Math.max(1, weekMax - weekMin);

  const navItems: {id: AppTab; label: string; Icon: typeof CloudSun}[] = [
    {id: 'forecast', label: 'Forecast', Icon: CloudSun},
    {id: 'widget', label: 'Widget', Icon: LayoutGrid},
    {id: 'locations', label: 'Locations', Icon: Compass},
  ];

  // --- FULL APPLICATION ---
  return (
    <div className="min-h-screen pb-20 md:pb-12">
      {/* Top Bar Contract: [Brand wordmark] — [Nav links] — [1 primary action] */}
      <header
        className="sticky top-0 z-30 pt-safe backdrop-blur-md transition-colors duration-500"
        style={{
          backgroundColor: `${palette.backdrop}D9`,
          borderBottom: `1px solid ${palette.backdropBorder}`,
        }}
      >
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-8 px-4 sm:h-16 sm:px-8">
          {/* Zone 1: Single wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('forecast')}
            className="shrink-0 whitespace-nowrap font-display text-lg font-semibold tracking-tight transition-opacity hover:opacity-80 sm:text-xl"
            style={{color: palette.backdropInk}}
          >
            PixelCast
          </button>

          {/* Zone 2: Clean single-line text nav links (desktop) */}
          <nav className="hidden items-center gap-7 md:flex" aria-label="Main navigation">
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className="relative h-10 shrink-0 whitespace-nowrap text-sm font-medium transition-opacity hover:opacity-100"
                  style={{
                    color: active ? palette.backdropInk : palette.backdropMuted,
                  }}
                >
                  {item.label}
                  {active && (
                    <span
                      className="absolute inset-x-0 bottom-0 h-[2px]"
                      style={{backgroundColor: palette.backdropInk}}
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single primary action */}
          <div className="flex shrink-0 items-center">
            <PWAInstallButton
              accentBg={palette.backdropInk}
              accentText={palette.backdropSurface}
              surfaceBg={palette.backdropSurface}
              surfaceText={palette.backdropInk}
              borderColor={palette.backdropBorder}
              onOpenWidgetGuide={() => setActiveTab('widget')}
            />
          </div>
        </div>
      </header>

      {/* Main Content Stage */}
      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-8 sm:py-10">
        {error && !activeWeather && (
          <div
            className="mx-auto max-w-md rounded-2xl p-6 text-center"
            style={{
              backgroundColor: palette.backdropSurface,
              border: `1px solid ${palette.backdropBorder}`,
            }}
          >
            <p className="text-sm font-medium" style={{color: palette.backdropInk}}>
              {error}
            </p>
            <button
              type="button"
              onClick={() => loadLocationWeather(activeLocation, {snapToLiveHour: true})}
              className="mt-4 inline-flex h-10 items-center gap-2 rounded-xl px-4 text-sm font-semibold"
              style={{backgroundColor: palette.backdropInk, color: palette.backdropSurface}}
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Retry
            </button>
          </div>
        )}

        {isLoading && !activeWeather && (
          <div className="flex min-h-[55vh] flex-col items-center justify-center gap-3">
            <Loader2
              className="h-7 w-7 animate-spin"
              style={{color: palette.backdropInk}}
              aria-hidden="true"
            />
            <p className="text-sm" style={{color: palette.backdropMuted}}>
              Loading live forecast for {activeLocation.name}…
            </p>
          </div>
        )}

        {activeWeather && activeTab === 'forecast' && activeHourPoint && (
          <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12 lg:gap-12">
            {/* LEFT: Hero Interactive Pixel Weather Card */}
            <section className="mx-auto w-full max-w-[490px] lg:col-span-6 lg:mx-0 lg:max-w-none">
              <PixelWeatherCard
                weather={activeWeather}
                selectedHour={selectedHour}
                onSelectHour={handleSelectHour}
                unit={unit}
              />

              {/* Clean Utility Controls directly beneath the card */}
              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 px-1">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setHasUserScrubbed(true);
                      setIsPlayingDay((p) => !p);
                    }}
                    className="inline-flex h-10 items-center gap-2 whitespace-nowrap rounded-xl px-3.5 text-xs font-semibold transition-opacity hover:opacity-88 sm:text-sm"
                    style={{
                      backgroundColor: isPlayingDay ? palette.backdropInk : palette.backdropSurface,
                      color: isPlayingDay ? palette.backdropSurface : palette.backdropInk,
                      border: `1px solid ${isPlayingDay ? palette.backdropInk : palette.backdropBorder}`,
                    }}
                  >
                    {isPlayingDay ? (
                      <>
                        <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Pause Day</span>
                      </>
                    ) : (
                      <>
                        <Play className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Play Day</span>
                      </>
                    )}
                  </button>

                  {(hasUserScrubbed || selectedHour !== activeWeather.currentHour) && (
                    <button
                      type="button"
                      onClick={handleSnapLive}
                      className="inline-flex h-10 items-center gap-1.5 whitespace-nowrap rounded-xl px-3 text-xs font-medium transition-opacity hover:opacity-80 sm:text-sm"
                      style={{
                        color: palette.backdropInk,
                        backgroundColor: palette.backdropSurface,
                        border: `1px solid ${palette.backdropBorder}`,
                      }}
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Live</span>
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  {/* °C / °F toggle */}
                  <div
                    className="inline-flex h-10 items-center rounded-xl p-1"
                    style={{
                      backgroundColor: palette.backdropSurface,
                      border: `1px solid ${palette.backdropBorder}`,
                    }}
                    role="group"
                    aria-label="Temperature unit"
                  >
                    {(['C', 'F'] as const).map((u) => {
                      const active = unit === u;
                      return (
                        <button
                          key={u}
                          type="button"
                          onClick={() => setUnit(u)}
                          className="h-8 rounded-lg px-2.5 font-mono text-xs font-semibold transition-colors"
                          style={{
                            backgroundColor: active ? palette.backdropInk : 'transparent',
                            color: active ? palette.backdropSurface : palette.backdropMuted,
                          }}
                        >
                          °{u}
                        </button>
                      );
                    })}
                  </div>

                  {/* Manual Refresh */}
                  <button
                    type="button"
                    onClick={() => loadLocationWeather(activeLocation, {silent: true})}
                    disabled={isRefreshing}
                    aria-label="Refresh forecast"
                    title="Refresh forecast"
                    className="flex h-10 w-10 items-center justify-center rounded-xl transition-opacity hover:opacity-80 disabled:opacity-50"
                    style={{
                      backgroundColor: palette.backdropSurface,
                      color: palette.backdropInk,
                      border: `1px solid ${palette.backdropBorder}`,
                    }}
                  >
                    <RefreshCw
                      className={`h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`}
                      aria-hidden="true"
                    />
                  </button>
                </div>
              </div>
            </section>

            {/* RIGHT: Clean Conditions & 7-Day Forecast */}
            <section className="space-y-8 lg:col-span-6 lg:pt-2">
              {/* Unboxed Headline Metadata */}
              <div>
                <div
                  className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium tabular-nums"
                  style={{color: palette.backdropMuted}}
                >
                  <span>
                    {selectedHour === activeWeather.currentHour
                      ? `Live · ${formatHourShort(selectedHour)}`
                      : `Forecast · ${formatHourShort(selectedHour)}`}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    Updated {formatUpdatedAgo(activeWeather.fetchedAt)}
                    {activeWeather.isFromCache ? ' (cached)' : ''}
                  </span>
                </div>

                <h1
                  className="mt-2 font-display text-3xl font-semibold leading-tight tracking-tight sm:text-4xl"
                  style={{color: palette.backdropInk, textWrap: 'balance'}}
                >
                  {activeHourPoint.conditionLabel} in {activeWeather.location.name}
                </h1>

                <p
                  className="mt-2 text-sm leading-relaxed tabular-nums sm:text-base"
                  style={{color: palette.backdropMuted}}
                >
                  Feels like {convertTemp(activeHourPoint.apparentTempC, unit)}°
                  {activeWeather.daily[0] && (
                    <>
                      {' · '}High {convertTemp(activeWeather.daily[0].tempMaxC, unit)}° / Low{' '}
                      {convertTemp(activeWeather.daily[0].tempMinC, unit)}°
                    </>
                  )}
                  {' · '}Sunrise {activeWeather.sunriseFormatted} · Sunset{' '}
                  {activeWeather.sunsetFormatted}
                </p>
              </div>

              {/* 2×3 Atmospheric Metrics Grid (hairline dividers, no nested box soup) */}
              <div
                className="grid grid-cols-2 gap-x-8 gap-y-5 border-y py-6 sm:grid-cols-3"
                style={{borderColor: palette.backdropBorder}}
              >
                {[
                  {label: 'Rain chance', value: `${activeHourPoint.precipProb}%`},
                  {label: 'Wind', value: `${Math.round(activeHourPoint.windKph)} km/h`},
                  {label: 'Humidity', value: `${activeHourPoint.humidity}%`},
                  {label: 'UV index', value: activeHourPoint.uvIndex.toFixed(1)},
                  {label: 'Cloud cover', value: `${activeHourPoint.cloudCover}%`},
                  {label: 'Pressure', value: `${Math.round(activeHourPoint.pressureHpa)} hPa`},
                ].map((metric) => (
                  <div key={metric.label}>
                    <div className="text-xs font-medium" style={{color: palette.backdropMuted}}>
                      {metric.label}
                    </div>
                    <div
                      className="mt-1 font-mono text-xl font-semibold tracking-tight tabular-nums"
                      style={{color: palette.backdropInk}}
                    >
                      {metric.value}
                    </div>
                  </div>
                ))}
              </div>

              {/* 7-Day Forecast Rows */}
              <div>
                <div className="mb-3 flex items-center justify-between">
                  <h2
                    className="font-display text-base font-semibold"
                    style={{color: palette.backdropInk}}
                  >
                    7-day outlook
                  </h2>
                  <button
                    type="button"
                    onClick={() => setActiveTab('widget')}
                    className="text-xs font-semibold hover:underline"
                    style={{color: palette.backdropInk}}
                  >
                    Customize home widget →
                  </button>
                </div>

                <div
                  className="divide-y"
                  style={{borderColor: palette.backdropBorder}}
                >
                  {activeWeather.daily.map((day) => {
                    const leftPct = ((day.tempMinC - weekMin) / weekSpan) * 100;
                    const widthPct = Math.max(8, ((day.tempMaxC - day.tempMinC) / weekSpan) * 100);
                    const iconType =
                      [51, 53, 55, 61, 63, 65, 80, 81, 82, 95, 96, 99].includes(day.weatherCode)
                        ? 'rain'
                        : [71, 73, 75, 77, 85, 86].includes(day.weatherCode)
                        ? 'snow'
                        : [2, 3, 45, 48].includes(day.weatherCode)
                        ? 'cloud'
                        : 'sun';

                    return (
                      <div
                        key={day.date}
                        className="grid grid-cols-[60px_28px_1fr_84px] items-center gap-3 py-3 text-sm"
                        style={{borderColor: palette.backdropBorder}}
                      >
                        <span
                          className="font-medium"
                          style={{color: palette.backdropInk}}
                        >
                          {day.dayName}
                        </span>
                        <div className="flex items-center justify-center">
                          <TimelineIcon
                            type={iconType}
                            color={palette.backdropInk}
                            size={16}
                          />
                        </div>
                        <div className="flex items-center gap-3">
                          <span
                            className="w-8 text-right font-mono text-xs tabular-nums"
                            style={{color: palette.backdropMuted}}
                          >
                            {day.precipProbMax > 0 ? `${day.precipProbMax}%` : ''}
                          </span>
                          <div
                            className="relative h-1.5 flex-1 overflow-hidden rounded-full"
                            style={{backgroundColor: `${palette.backdropInk}1C`}}
                          >
                            <div
                              className="absolute inset-y-0 rounded-full"
                              style={{
                                left: `${leftPct}%`,
                                width: `${widthPct}%`,
                                backgroundColor: palette.skyTop,
                              }}
                            />
                          </div>
                        </div>
                        <div className="flex items-center justify-end gap-2 font-mono text-xs tabular-nums">
                          <span style={{color: palette.backdropMuted}}>
                            {convertTemp(day.tempMinC, unit)}°
                          </span>
                          <span
                            className="font-semibold"
                            style={{color: palette.backdropInk}}
                          >
                            {convertTemp(day.tempMaxC, unit)}°
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>
          </div>
        )}

        {activeWeather && activeTab === 'widget' && (
          <WidgetStudioView
            weather={activeWeather}
            selectedHour={selectedHour}
            onSelectHour={handleSelectHour}
            unit={unit}
            palette={palette}
            onLaunchStandalone={handleLaunchStandalone}
          />
        )}

        {activeTab === 'locations' && (
          <LocationsView
            savedLocations={savedLocations}
            activeLocation={activeLocation}
            weatherById={weatherById}
            unit={unit}
            palette={palette}
            onSelectLocation={handleSelectLocation}
            onAddLocation={handleAddLocation}
            onRemoveLocation={handleRemoveLocation}
          />
        )}
      </main>

      {/* Mobile Fixed Bottom Tab Bar (Thumb Zone, compact height <= 60px) */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-40 grid h-15 grid-cols-3 items-center backdrop-blur-md pb-safe md:hidden"
        style={{
          backgroundColor: `${palette.backdropSurface}EA`,
          borderTop: `1px solid ${palette.backdropBorder}`,
        }}
      >
        {navItems.map((item) => {
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className="flex h-full flex-col items-center justify-center gap-0.5 transition-opacity"
              style={{color: active ? palette.backdropInk : palette.backdropMuted}}
            >
              <item.Icon className="h-5 w-5" strokeWidth={active ? 2.2 : 1.7} aria-hidden="true" />
              <span className="text-[11px] font-medium leading-none">{item.label}</span>
            </button>
          );
        })}
      </nav>

      <OfflineIndicator />
    </div>
  );
}
