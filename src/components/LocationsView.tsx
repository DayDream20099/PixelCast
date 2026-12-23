import React, {useEffect, useRef, useState} from 'react';
import {Check, Loader2, MapPin, Navigation, Plus, Search, Trash2} from 'lucide-react';
import type {ScenePalette} from '../lib/palettes';
import {
  POPULAR_LOCATIONS,
  reverseGeocode,
  searchLocations,
} from '../lib/weatherService';
import type {SavedLocation, TemperatureUnit, WeatherData} from '../types/weather';
import {CompactWidget} from './MiniWidgets';

interface LocationsViewProps {
  savedLocations: SavedLocation[];
  activeLocation: SavedLocation;
  weatherById: Record<string, WeatherData | undefined>;
  unit: TemperatureUnit;
  palette: ScenePalette;
  onSelectLocation: (loc: SavedLocation) => void;
  onAddLocation: (loc: SavedLocation) => void;
  onRemoveLocation: (id: string) => void;
}

export const LocationsView: React.FC<LocationsViewProps> = ({
  savedLocations,
  activeLocation,
  weatherById,
  unit,
  palette,
  onSelectLocation,
  onAddLocation,
  onRemoveLocation,
}) => {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SavedLocation[]>([]);
  const [searching, setSearching] = useState(false);
  const [locating, setLocating] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
    const q = query.trim();
    if (q.length < 2) {
      setResults([]);
      setSearching(false);
      return;
    }
    setSearching(true);
    timerRef.current = window.setTimeout(async () => {
      try {
        const hits = await searchLocations(q);
        setResults(hits);
      } catch {
        setResults([]);
      } finally {
        setSearching(false);
      }
    }, 280);
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, [query]);

  const handleUseMyLocation = () => {
    if (!navigator.geolocation) {
      setGpsError('Geolocation is not supported in this browser.');
      return;
    }
    setGpsError(null);
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const loc = await reverseGeocode(pos.coords.latitude, pos.coords.longitude);
          onAddLocation(loc);
          onSelectLocation(loc);
        } finally {
          setLocating(false);
        }
      },
      () => {
        setGpsError('Location permission denied. Search for any city above instead.');
        setLocating(false);
      },
      {timeout: 10000}
    );
  };

  const savedIds = new Set(savedLocations.map((l) => l.id));

  return (
    <div className="space-y-10">
      {/* Header & Search */}
      <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1
            className="font-display text-2xl font-semibold tracking-tight sm:text-3xl"
            style={{color: palette.backdropInk}}
          >
            Saved locations
          </h1>
          <p className="mt-1 text-sm" style={{color: palette.backdropMuted}}>
            Track real-time weather across your favorite places. Tap any tile to switch your live scene.
          </p>
        </div>
        <button
          type="button"
          onClick={handleUseMyLocation}
          disabled={locating}
          className="inline-flex h-11 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl px-4 text-sm font-semibold transition-opacity hover:opacity-90 disabled:opacity-60"
          style={{backgroundColor: palette.backdropInk, color: palette.backdropSurface}}
        >
          {locating ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <Navigation className="h-4 w-4" aria-hidden="true" />
          )}
          <span>{locating ? 'Locating…' : 'Use My Location'}</span>
        </button>
      </div>

      {gpsError && (
        <p className="text-sm font-medium" style={{color: '#B43E32'}}>
          {gpsError}
        </p>
      )}

      {/* Search input */}
      <div className="relative max-w-xl">
        <Search
          className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 opacity-60"
          style={{color: palette.backdropInk}}
          aria-hidden="true"
        />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search cities, towns, or Highlands…"
          aria-label="Search locations"
          className="h-12 w-full rounded-2xl pl-11 pr-10 text-sm outline-none transition-colors focus-visible:ring-2"
          style={{
            backgroundColor: palette.backdropSurface,
            color: palette.backdropInk,
            border: `1px solid ${palette.backdropBorder}`,
          }}
        />
        {searching && (
          <Loader2
            className="absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin opacity-60"
            style={{color: palette.backdropInk}}
            aria-hidden="true"
          />
        )}

        {/* Instant search results dropdown */}
        {results.length > 0 && (
          <div
            className="mt-2 overflow-hidden rounded-2xl shadow-lg"
            style={{
              backgroundColor: palette.backdropSurface,
              border: `1px solid ${palette.backdropBorder}`,
            }}
          >
            {results.map((hit) => {
              const alreadySaved = savedIds.has(hit.id);
              return (
                <button
                  key={hit.id}
                  type="button"
                  onClick={() => {
                    onAddLocation(hit);
                    onSelectLocation(hit);
                    setQuery('');
                    setResults([]);
                  }}
                  className="flex w-full items-center justify-between gap-3 border-b px-4 py-3 text-left text-sm transition-colors last:border-b-0 hover:bg-black/5"
                  style={{
                    color: palette.backdropInk,
                    borderColor: palette.backdropBorder,
                  }}
                >
                  <div className="min-w-0">
                    <div className="truncate font-medium">{hit.name}</div>
                    <div className="truncate text-xs" style={{color: palette.backdropMuted}}>
                      {[hit.region, hit.country].filter(Boolean).join(', ')}
                    </div>
                  </div>
                  {alreadySaved ? (
                    <Check className="h-4 w-4 shrink-0 opacity-60" aria-hidden="true" />
                  ) : (
                    <Plus className="h-4 w-4 shrink-0 opacity-60" aria-hidden="true" />
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Saved Locations Grid with Live Miniature Pixel Cards */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 sm:gap-6">
        {savedLocations.map((loc) => {
          const data = weatherById[loc.id];
          const isActive = loc.id === activeLocation.id;
          return (
            <div key={loc.id} className="group relative flex flex-col gap-2">
              {data ? (
                <div
                  className="rounded-[24px] transition-all"
                  style={{
                    boxShadow: isActive ? `0 0 0 3px ${palette.backdropInk}` : undefined,
                  }}
                >
                  <CompactWidget
                    weather={data}
                    unit={unit}
                    onClick={() => onSelectLocation(loc)}
                  />
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => onSelectLocation(loc)}
                  className="flex aspect-square w-full flex-col items-start justify-between rounded-[22px] p-4 text-left"
                  style={{
                    backgroundColor: palette.backdropSurface,
                    color: palette.backdropInk,
                    border: `1px solid ${isActive ? palette.backdropInk : palette.backdropBorder}`,
                  }}
                >
                  <div>
                    <div className="font-display text-sm font-semibold">{loc.name}</div>
                    <div className="mt-0.5 text-xs" style={{color: palette.backdropMuted}}>
                      {loc.country}
                    </div>
                  </div>
                  <div className="text-xs" style={{color: palette.backdropMuted}}>
                    Tap to load
                  </div>
                </button>
              )}

              <div className="flex items-center justify-between px-1">
                <span className="truncate text-xs" style={{color: palette.backdropMuted}}>
                  {isActive ? 'Active scene' : loc.country}
                </span>
                {savedLocations.length > 1 && (
                  <button
                    type="button"
                    onClick={() => onRemoveLocation(loc.id)}
                    aria-label={`Remove ${loc.name}`}
                    className="flex h-7 w-7 items-center justify-center rounded-full opacity-55 transition-opacity hover:opacity-100"
                    style={{color: palette.backdropInk}}
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Quick-add popular destinations not yet saved */}
      {POPULAR_LOCATIONS.some((p) => !savedIds.has(p.id)) && (
        <div
          className="border-t pt-8"
          style={{borderColor: palette.backdropBorder}}
        >
          <h2 className="font-display text-base font-semibold" style={{color: palette.backdropInk}}>
            Explore other vistas
          </h2>
          <div className="mt-4 flex flex-wrap gap-2.5">
            {POPULAR_LOCATIONS.filter((p) => !savedIds.has(p.id)).map((loc) => (
              <button
                key={loc.id}
                type="button"
                onClick={() => {
                  onAddLocation(loc);
                  onSelectLocation(loc);
                }}
                className="inline-flex h-10 items-center gap-2 whitespace-nowrap rounded-xl px-4 text-sm font-medium transition-opacity hover:opacity-85"
                style={{
                  backgroundColor: palette.backdropSurface,
                  color: palette.backdropInk,
                  border: `1px solid ${palette.backdropBorder}`,
                }}
              >
                <MapPin className="h-3.5 w-3.5 opacity-60" aria-hidden="true" />
                <span>{loc.name}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
