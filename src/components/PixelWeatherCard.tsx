import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {lerpPalette, SCENE_IMAGES, SCENE_PALETTES, type ScenePalette} from '../lib/palettes';
import {drawMorphingTemp} from '../lib/pixelFont';
import {convertTemp, formatHourShort} from '../lib/weatherService';
import type {HourlyPoint, SceneMood, TemperatureUnit, WeatherData} from '../types/weather';
import {TimelineIcon} from './TimelineIcon';

const OVERLAY_W = 160;
const OVERLAY_H = 160;
const BANK_Y = 123; // Matches solid dark bank line inside extracted 640x640 PNGs (492/640 * 160)

// Deterministic animated particles for living rain/snow/stars overlays on top of authentic pixel scenes
function hash(n: number): number {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

const RAIN_DROPS = Array.from({length: 56}, (_, i) => ({
  x: hash(i * 11.3) * (OVERLAY_W + 40),
  y: hash(i * 17.7) * BANK_Y,
  len: 4 + Math.floor(hash(i * 23.1) * 5),
  speed: 62 + hash(i * 29.3) * 42,
}));

const SNOW_FLAKES = Array.from({length: 54}, (_, i) => ({
  x: hash(i * 7.3) * OVERLAY_W,
  y: hash(i * 13.9) * BANK_Y,
  speed: 9 + hash(i * 19.1) * 14,
  drift: hash(i * 23.7) * Math.PI * 2,
}));

const TWINKLE_STARS = Array.from({length: 18}, (_, i) => ({
  x: 12 + Math.floor(hash(i * 3.7) * 136),
  y: 8 + Math.floor(hash(i * 5.9) * 52),
  phase: hash(i * 9.1) * Math.PI * 2,
}));

interface PixelWeatherCardProps {
  weather: WeatherData;
  selectedHour: number;
  onSelectHour: (hour: number) => void;
  unit: TemperatureUnit;
  onCanvasReady?: (canvas: HTMLCanvasElement | null) => void;
  compactChrome?: boolean;
  className?: string;
}

const ALL_SCENE_URLS = Array.from(new Set(Object.values(SCENE_IMAGES)));

export const PixelWeatherCard: React.FC<PixelWeatherCardProps> = ({
  weather,
  selectedHour,
  onSelectHour,
  unit,
  onCanvasReady,
  compactChrome = false,
  className = '',
}) => {
  const overlayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const isDraggingRef = useRef(false);

  const activePoint: HourlyPoint = weather.hourly[selectedHour] ?? weather.hourly[0];
  const targetPalette = SCENE_PALETTES[activePoint.mood];
  const targetSceneUrl = SCENE_IMAGES[activePoint.mood];
  const displayTemp = String(convertTemp(activePoint.tempC, unit));

  // Preload all 7 authentic weather scene PNGs immediately so color crossfades never flicker or lag
  useEffect(() => {
    ALL_SCENE_URLS.forEach((src) => {
      const img = new Image();
      img.src = src;
    });
  }, []);

  // Dual-layer smooth crossfade state for unmistakable color & scene transition
  const [sceneLayers, setSceneLayers] = useState<{
    prevUrl: string;
    currUrl: string;
    transitionKey: number;
  }>({
    prevUrl: targetSceneUrl,
    currUrl: targetSceneUrl,
    transitionKey: 0,
  });
  const [currVisible, setCurrVisible] = useState(true);

  useEffect(() => {
    setSceneLayers((prev) => {
      if (prev.currUrl === targetSceneUrl) return prev;
      return {
        prevUrl: prev.currUrl,
        currUrl: targetSceneUrl,
        transitionKey: prev.transitionKey + 1,
      };
    });
  }, [targetSceneUrl]);

  useEffect(() => {
    if (sceneLayers.transitionKey === 0) return;
    setCurrVisible(false);
    const raf = requestAnimationFrame(() => {
      requestAnimationFrame(() => setCurrVisible(true));
    });
    return () => cancelAnimationFrame(raf);
  }, [sceneLayers.transitionKey]);

  // Expose composite PNG snapshot helper via a hidden offscreen canvas when requested
  const exportCanvasRef = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    if (!onCanvasReady) return;
    if (!exportCanvasRef.current) {
      exportCanvasRef.current = document.createElement('canvas');
      exportCanvasRef.current.width = 640;
      exportCanvasRef.current.height = 640;
    }
    const off = exportCanvasRef.current;
    const ctx = off.getContext('2d');
    if (!ctx) return;

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(img, 0, 0, 640, 640);
      if (overlayCanvasRef.current) {
        ctx.drawImage(overlayCanvasRef.current, 0, 0, 640, 640);
      }
      onCanvasReady(off);
    };
    img.src = targetSceneUrl;
  }, [onCanvasReady, targetSceneUrl, displayTemp]);

  // Animation refs for smooth palette color fade & morphing chunky pixel digits
  const animRef = useRef<{
    fromPalette: ScenePalette;
    toPalette: ScenePalette;
    paletteStartMs: number;
    prevTemp: string;
    currTemp: string;
    tempStartMs: number;
    mood: SceneMood;
    windKph: number;
  }>({
    fromPalette: targetPalette,
    toPalette: targetPalette,
    paletteStartMs: 0,
    prevTemp: displayTemp,
    currTemp: displayTemp,
    tempStartMs: 0,
    mood: activePoint.mood,
    windKph: activePoint.windKph,
  });

  useEffect(() => {
    const st = animRef.current;
    const now = performance.now();

    if (st.toPalette !== targetPalette) {
      const elapsed = Math.min(1, (now - st.paletteStartMs) / 900);
      st.fromPalette = lerpPalette(st.fromPalette, st.toPalette, elapsed);
      st.toPalette = targetPalette;
      st.paletteStartMs = now;
    }
    if (st.currTemp !== displayTemp) {
      st.prevTemp = st.currTemp;
      st.currTemp = displayTemp;
      st.tempStartMs = now;
    }
    st.mood = activePoint.mood;
    st.windKph = activePoint.windKph;
  }, [activePoint.mood, activePoint.windKph, displayTemp, targetPalette]);

  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setPrefersReducedMotion(mq.matches);
    const handler = (e: MediaQueryListEvent) => setPrefersReducedMotion(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  // Transparent pixel overlay loop: morphing chunky temp digits + gentle live rain / snow / twinkling stars
  useEffect(() => {
    const canvas = overlayCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastFrameTime = 0;
    const startWall = performance.now();

    const frame = (now: number) => {
      const minDelta = prefersReducedMotion ? 500 : 32;
      if (now - lastFrameTime >= minDelta) {
        lastFrameTime = now;
        const st = animRef.current;
        const palT = prefersReducedMotion ? 1 : Math.min(1, (now - st.paletteStartMs) / 900);
        const easedPalT = 1 - Math.pow(1 - palT, 2.2);
        const palette = lerpPalette(st.fromPalette, st.toPalette, easedPalT);
        const tempT = prefersReducedMotion ? 1 : Math.min(1, (now - st.tempStartMs) / 360);
        const timeSec = prefersReducedMotion ? 0 : (now - startWall) / 1000;

        ctx.clearRect(0, 0, OVERLAY_W, OVERLAY_H);
        ctx.imageSmoothingEnabled = false;

        // Subtle live rain streaks on rain/storm moods
        if (st.mood === 'rain' || st.mood === 'storm') {
          const count = st.mood === 'storm' ? RAIN_DROPS.length : 38;
          ctx.fillStyle = palette.highlight;
          ctx.globalAlpha = 0.55;
          for (let i = 0; i < count; i++) {
            const r = RAIN_DROPS[i];
            const y = (r.y + timeSec * r.speed * (st.mood === 'storm' ? 1.25 : 0.95)) % BANK_Y;
            const x = ((r.x - y * 0.42) % OVERLAY_W + OVERLAY_W) % OVERLAY_W;
            for (let k = 0; k < r.len; k++) {
              const py = Math.round(y + k);
              if (py < BANK_Y) ctx.fillRect(Math.round(x - k * 0.4), py, 1, 1);
            }
          }
          ctx.globalAlpha = 1;

          // Subtle lightning shimmer in thunderstorm mode
          if (st.mood === 'storm' && Math.sin(timeSec * 0.9) > 0.985) {
            ctx.fillStyle = palette.highlight;
            ctx.globalAlpha = 0.16;
            ctx.fillRect(0, 0, OVERLAY_W, BANK_Y);
            ctx.globalAlpha = 1;
          }
        }

        // Gentle falling snowflakes on snow mood
        if (st.mood === 'snow') {
          ctx.fillStyle = '#FFFFFF';
          ctx.globalAlpha = 0.9;
          for (let i = 0; i < SNOW_FLAKES.length; i++) {
            const s = SNOW_FLAKES[i];
            const y = (s.y + timeSec * s.speed) % BANK_Y;
            const x = ((s.x + Math.sin(timeSec * 1.4 + s.drift) * 6) % OVERLAY_W + OVERLAY_W) % OVERLAY_W;
            ctx.fillRect(Math.round(x), Math.round(y), 1, 1);
          }
          ctx.globalAlpha = 1;
        }

        // Soft twinkling star accents on clear night & dusk
        if (st.mood === 'night' || st.mood === 'dusk') {
          ctx.fillStyle = palette.highlight;
          for (let i = 0; i < TWINKLE_STARS.length; i++) {
            const s = TWINKLE_STARS[i];
            const tw = 0.5 + 0.5 * Math.sin(timeSec * 2.4 + s.phase);
            if (tw > 0.72) {
              ctx.globalAlpha = (tw - 0.72) * 2.8;
              ctx.fillRect(s.x, s.y, 1, 1);
            }
          }
          ctx.globalAlpha = 1;
        }

        // Kinetic morphing chunky pixel temperature digits (top-right slot)
        drawMorphingTemp(
          ctx,
          st.prevTemp,
          st.currTemp,
          tempT,
          OVERLAY_W - 8,
          10,
          2,
          palette.highlight,
          palette.ink
        );
      }
      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, [prefersReducedMotion]);

  // Normalized bar heights from the day's actual temperature range
  const {minTemp, maxTemp} = useMemo(() => {
    const temps = weather.hourly.map((h) => h.tempC);
    const min = Math.min(...temps);
    const max = Math.max(...temps);
    return {minTemp: min, maxTemp: max === min ? min + 1 : max};
  }, [weather.hourly]);

  const pickHourFromClientX = useCallback(
    (clientX: number) => {
      const el = trackRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
      const hour = Math.max(0, Math.min(23, Math.floor(ratio * 24)));
      if (hour !== selectedHour) onSelectHour(hour);
    },
    [onSelectHour, selectedHour]
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    isDraggingRef.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    pickHourFromClientX(e.clientX);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingRef.current) return;
    pickHourFromClientX(e.clientX);
  };

  const handlePointerUp = () => {
    isDraggingRef.current = false;
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
      e.preventDefault();
      onSelectHour(Math.min(23, selectedHour + 1));
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
      e.preventDefault();
      onSelectHour(Math.max(0, selectedHour - 1));
    } else if (e.key === 'Home') {
      e.preventDefault();
      onSelectHour(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      onSelectHour(23);
    }
  };

  const indicatorLeftPct = ((selectedHour + 0.5) / 24) * 100;
  const labelShift =
    selectedHour <= 1 ? 'translateX(-12%)' : selectedHour >= 22 ? 'translateX(-88%)' : 'translateX(-50%)';

  // Subtle frost tint for snowy real-world conditions, warm dusk tint for twilight
  const imageFilter =
    activePoint.mood === 'snow'
      ? 'saturate(0.75) brightness(1.12) hue-rotate(12deg)'
      : activePoint.mood === 'dusk'
      ? 'saturate(1.08) sepia(0.18) brightness(1.05)'
      : activePoint.mood === 'storm'
      ? 'brightness(0.84) contrast(1.08)'
      : 'none';

  return (
    <div
      className={`relative aspect-square w-full select-none overflow-hidden rounded-[28px] shadow-[0_24px_60px_-20px_rgba(12,20,34,0.38)] transition-colors duration-900 ease-out ${className}`}
      style={{backgroundColor: targetPalette.ink}}
    >
      {/* LAYER 1: Previous Authentic Pixel Art Scene (holds underneath while new mood fades in) */}
      <img
        src={sceneLayers.prevUrl}
        alt=""
        aria-hidden="true"
        draggable={false}
        className="pixelated pointer-events-none absolute inset-0 h-full w-full object-cover"
      />

      {/* LAYER 2: Active Authentic Pixel Art Scene with silky 900ms crossfade & color shift */}
      <img
        key={sceneLayers.transitionKey}
        src={sceneLayers.currUrl}
        alt={`${weather.location.name} weather pixel scene: ${activePoint.conditionLabel}, ${displayTemp} degrees ${unit}`}
        draggable={false}
        className="pixelated pointer-events-none absolute inset-0 h-full w-full object-cover"
        style={{
          opacity: currVisible ? 1 : 0,
          filter: imageFilter,
          transition: prefersReducedMotion
            ? 'none'
            : 'opacity 900ms cubic-bezier(0.22, 1, 0.36, 1), filter 900ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
      />

      {/* Seamless color-matched atmospheric veil softening the mood switch */}
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-[77%]"
        style={{
          backgroundColor: targetPalette.skyTop,
          opacity: 0.04,
          mixBlendMode: 'color',
          transition: 'background-color 900ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
        aria-hidden="true"
      />

      {/* Smooth solid bank cover matched to palette.ink so crossfades look razor clean under timeline */}
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[23%]"
        style={{
          backgroundColor: targetPalette.ink,
          transition: 'background-color 900ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
        aria-hidden="true"
      />

      {/* LAYER 3: Crisp Live Pixel Overlay Canvas (morphing temp digits + rain / snow / stars) */}
      <canvas
        ref={overlayCanvasRef}
        width={OVERLAY_W}
        height={OVERLAY_H}
        className="pixelated pointer-events-none absolute inset-0 h-full w-full"
        aria-hidden="true"
      />

      {/* Top-left location + condition label */}
      <div
        className={`pointer-events-none absolute left-0 top-0 ${compactChrome ? 'p-4' : 'p-6 sm:p-7'}`}
        style={{maxWidth: '58%'}}
      >
        <h2
          className="truncate font-display font-medium leading-tight tracking-[-0.01em] transition-colors duration-700"
          style={{
            color: targetPalette.textPrimary,
            fontSize: compactChrome ? 'clamp(1rem, 4.5vw, 1.25rem)' : 'clamp(1.25rem, 3.8vw, 1.7rem)',
            textShadow: `0 1px 0 ${targetPalette.ink}99`,
          }}
        >
          {weather.location.name}
        </h2>
        <p
          className="mt-0.5 truncate leading-snug transition-colors duration-700"
          style={{
            color: targetPalette.textSecondary,
            fontSize: compactChrome ? '0.72rem' : 'clamp(0.8rem, 2.2vw, 0.95rem)',
            textShadow: `0 1px 0 ${targetPalette.ink}99`,
          }}
        >
          {activePoint.conditionLabel}
        </p>
      </div>

      {/* Bottom Interactive 24-hour Scrubbing Timeline */}
      <div
        className={`absolute inset-x-0 bottom-0 ${compactChrome ? 'px-3.5 pb-2.5' : 'px-5 pb-3.5 sm:px-7 sm:pb-4.5'}`}
        style={{paddingTop: '10%'}}
      >
        <div
          ref={trackRef}
          role="slider"
          tabIndex={0}
          aria-label="Hourly forecast scrubber"
          aria-valuemin={0}
          aria-valuemax={23}
          aria-valuenow={selectedHour}
          aria-valuetext={`${formatHourShort(selectedHour)}, ${displayTemp} degrees ${unit}, ${activePoint.conditionLabel}`}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onKeyDown={handleKeyDown}
          className="group relative cursor-ew-resize touch-none outline-none focus-visible:rounded-lg focus-visible:ring-2 focus-visible:ring-white/60"
        >
          {/* Floating hour label + pixel weather icon hovering above selected bar */}
          <div
            className="pointer-events-none relative mb-1.5 h-11 w-full"
            aria-hidden="true"
          >
            <div
              className="absolute bottom-0 flex flex-col items-center gap-1 transition-all duration-200 ease-out"
              style={{
                left: `${indicatorLeftPct}%`,
                transform: labelShift,
              }}
            >
              <span
                className="whitespace-nowrap font-sans font-medium leading-none tracking-[-0.01em] tabular-nums transition-colors duration-700"
                style={{
                  color: targetPalette.textPrimary,
                  fontSize: compactChrome ? '0.68rem' : '0.82rem',
                  textShadow: `0 1px 2px ${targetPalette.ink}`,
                }}
              >
                {formatHourShort(selectedHour)}
              </span>
              <div className="transition-transform duration-150 group-active:scale-110">
                <TimelineIcon
                  type={activePoint.icon}
                  color={targetPalette.highlight}
                  size={compactChrome ? 18 : 24}
                />
              </div>
            </div>
          </div>

          {/* 24 Vertical Temperature Bars */}
          <div
            className="grid grid-cols-24 items-end gap-[3px] sm:gap-[4px]"
            style={{height: compactChrome ? '24px' : '38px'}}
          >
            {weather.hourly.map((pt) => {
              const norm = (pt.tempC - minTemp) / (maxTemp - minTemp);
              const heightPct = 28 + Math.round(norm * 72);
              const isSelected = pt.hour === selectedHour;
              const isCurrent = pt.hour === weather.currentHour;
              const barColor = isSelected ? targetPalette.highlight : targetPalette.barFill;

              return (
                <button
                  key={pt.hour}
                  type="button"
                  tabIndex={-1}
                  onMouseEnter={() => {
                    if (!isDraggingRef.current && window.matchMedia('(hover: hover)').matches) {
                      onSelectHour(pt.hour);
                    }
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectHour(pt.hour);
                  }}
                  aria-label={`${formatHourShort(pt.hour)}: ${convertTemp(pt.tempC, unit)}° ${pt.conditionLabel}`}
                  className="relative flex h-full w-full items-end justify-center border-0 bg-transparent p-0 focus:outline-none"
                >
                  <span
                    className="block w-full transition-all duration-500 ease-out"
                    style={{
                      height: `${heightPct}%`,
                      backgroundColor: pt.isHatched && !isSelected ? 'transparent' : barColor,
                      backgroundImage:
                        pt.isHatched && !isSelected
                          ? `repeating-linear-gradient(45deg, ${targetPalette.barFill}, ${targetPalette.barFill} 2px, transparent 2px, transparent 4px)`
                          : undefined,
                      opacity: isSelected ? 1 : pt.hour < weather.currentHour ? 0.62 : 0.92,
                      boxShadow: isCurrent && !isSelected ? `0 -2px 0 ${targetPalette.highlight}` : undefined,
                    }}
                  />
                </button>
              );
            })}
          </div>

          {/* Axis Labels */}
          <div
            className="mt-1.5 grid grid-cols-24 font-sans font-medium leading-none tracking-tight tabular-nums transition-colors duration-700"
            style={{
              color: targetPalette.textSecondary,
              fontSize: compactChrome ? '0.6rem' : '0.72rem',
            }}
          >
            <span className="col-span-6 whitespace-nowrap text-left">12 am</span>
            <span className="col-span-6 whitespace-nowrap text-left">6 am</span>
            <span className="col-span-6 whitespace-nowrap text-left">Noon</span>
            <span className="col-span-6 whitespace-nowrap text-left">6 pm</span>
          </div>
        </div>
      </div>
    </div>
  );
};
