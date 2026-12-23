import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {lerpPalette, SCENE_IMAGES, SCENE_PALETTES, type ScenePalette} from '../lib/palettes';
import {drawMorphingTemp} from '../lib/pixelFont';
import {
  drawPrecipOverlay,
  getDaySunProgress,
  getNightMoonProgress,
  getStormFlashLevel,
} from '../lib/precipOverlay';
import {convertTemp, formatHourShort} from '../lib/weatherService';
import type {HourlyPoint, SceneMood, TemperatureUnit, WeatherData} from '../types/weather';
import {TimelineIcon} from './TimelineIcon';

const OVERLAY_W = 160;
const OVERLAY_H = 160;
const OVERLAY_SCALE = 2;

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
  const cardRef = useRef<HTMLDivElement | null>(null);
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

  // Animation refs for smooth palette color fade, orbiting sun/moon & morphing chunky pixel digits
  const initialMoonP = getNightMoonProgress(selectedHour, weather.sunriseHour, weather.sunsetHour);
  const initialSunP = getDaySunProgress(selectedHour, weather.sunriseHour, weather.sunsetHour);
  const animRef = useRef<{
    fromPalette: ScenePalette;
    toPalette: ScenePalette;
    paletteStartMs: number;
    prevTemp: string;
    currTemp: string;
    tempStartMs: number;
    mood: SceneMood;
    weatherCode: number;
    precipitationMm: number;
    windKph: number;
    targetMoonP: number;
    currentMoonP: number;
    targetSunP: number;
    currentSunP: number;
  }>({
    fromPalette: targetPalette,
    toPalette: targetPalette,
    paletteStartMs: 0,
    prevTemp: displayTemp,
    currTemp: displayTemp,
    tempStartMs: 0,
    mood: activePoint.mood,
    weatherCode: activePoint.weatherCode,
    precipitationMm: activePoint.precipitationMm,
    windKph: activePoint.windKph,
    targetMoonP: initialMoonP,
    currentMoonP: initialMoonP,
    targetSunP: initialSunP,
    currentSunP: initialSunP,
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
    st.weatherCode = activePoint.weatherCode;
    st.precipitationMm = activePoint.precipitationMm;
    st.windKph = activePoint.windKph;
    st.targetMoonP = getNightMoonProgress(selectedHour, weather.sunriseHour, weather.sunsetHour);
    st.targetSunP = getDaySunProgress(selectedHour, weather.sunriseHour, weather.sunsetHour);
  }, [
    activePoint.mood,
    activePoint.precipitationMm,
    activePoint.weatherCode,
    activePoint.windKph,
    displayTemp,
    selectedHour,
    targetPalette,
    weather.sunriseHour,
    weather.sunsetHour,
  ]);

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
    let lastNow = performance.now();
    const startWall = lastNow;

    const frame = (now: number) => {
      const dt = Math.min(0.1, Math.max(0.001, (now - lastNow) / 1000));
      lastNow = now;
      const st = animRef.current;
      const palT = prefersReducedMotion ? 1 : Math.min(1, (now - st.paletteStartMs) / 900);
      const easedPalT = 1 - Math.pow(1 - palT, 2.2);
      const palette = lerpPalette(st.fromPalette, st.toPalette, easedPalT);
      const tempT = prefersReducedMotion ? 1 : Math.min(1, (now - st.tempStartMs) / 360);
      const timeSec = (now - startWall) / 1000;

      // Frame-rate-independent smooth sun & moon orbit glide
      const orbitBlend = 1 - Math.exp(-9 * dt);
      st.currentMoonP += (st.targetMoonP - st.currentMoonP) * orbitBlend;
      st.currentSunP += (st.targetSunP - st.currentSunP) * orbitBlend;

      ctx.setTransform(OVERLAY_SCALE, 0, 0, OVERLAY_SCALE, 0, 0);
      ctx.clearRect(0, 0, OVERLAY_W, OVERLAY_H);
      ctx.imageSmoothingEnabled = false;

      drawPrecipOverlay({
        ctx,
        mood: st.mood,
        weatherCode: st.weatherCode,
        precipitationMm: st.precipitationMm,
        windKph: st.windKph,
        palette,
        timeSec,
        moonProgress: st.currentMoonP,
        sunProgress: st.currentSunP,
        suppressFlash: prefersReducedMotion,
      });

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

      // Iconic split-second cream-negative inverted flash on thunderstorm lightning strikes
      const flashLvl = getStormFlashLevel(timeSec, st.mood, prefersReducedMotion);
      if (cardRef.current) {
        if (flashLvl > 0.55) {
          cardRef.current.style.filter = 'invert(0.9) sepia(0.22) saturate(0.85) brightness(1.05)';
        } else if (flashLvl > 0.08) {
          cardRef.current.style.filter = `brightness(${1 + flashLvl * 0.38})`;
        } else {
          cardRef.current.style.filter = '';
        }
      }

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(rafId);
      if (cardRef.current) cardRef.current.style.filter = '';
    };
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
      ref={cardRef}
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

      {/* Smooth solid bank cover matched to palette.ink so crossfades & labels look razor clean */}
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[25.5%]"
        style={{
          backgroundColor: targetPalette.ink,
          transition: 'background-color 900ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
        aria-hidden="true"
      />

      {/* LAYER 3: Crisp Live Pixel Overlay Canvas (morphing temp digits + live rain / snow / stars) */}
      <canvas
        ref={overlayCanvasRef}
        width={OVERLAY_W * OVERLAY_SCALE}
        height={OVERLAY_H * OVERLAY_SCALE}
        className="pixelated pointer-events-none absolute inset-0 z-10 h-full w-full"
        aria-hidden="true"
      />

      {/* Top-left location + condition label */}
      <div
        className={`pointer-events-none absolute left-0 top-0 z-20 ${compactChrome ? 'p-4' : 'p-6 sm:p-7'}`}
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
        className={`absolute inset-x-0 bottom-0 z-20 ${compactChrome ? 'px-3.5 pb-2' : 'px-4 pb-2.5 sm:px-7 sm:pb-4'}`}
        style={{paddingTop: '4%'}}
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
          {/* Floating hour label + pixel weather icon hovering above selected bar (cleanly inside dark bank) */}
          <div
            className={`pointer-events-none relative mb-1 w-full ${compactChrome ? 'h-8' : 'h-8 sm:h-10'}`}
            aria-hidden="true"
          >
            <div
              className="absolute bottom-0 flex flex-col items-center gap-0.5 transition-all duration-200 ease-out"
              style={{
                left: `${indicatorLeftPct}%`,
                transform: labelShift,
              }}
            >
              <span
                className="whitespace-nowrap font-sans font-medium leading-none tracking-[-0.01em] tabular-nums transition-colors duration-700"
                style={{
                  color: targetPalette.textPrimary,
                  fontSize: compactChrome ? '0.62rem' : 'clamp(0.62rem, 2.2vw, 0.78rem)',
                  textShadow: `0 1px 2px ${targetPalette.ink}`,
                }}
              >
                {formatHourShort(selectedHour)}
              </span>
              <div className="transition-transform duration-150 group-active:scale-110">
                <TimelineIcon
                  type={activePoint.icon}
                  color={targetPalette.highlight}
                  size={compactChrome ? 16 : 19}
                />
              </div>
            </div>
          </div>

          {/* 24 Vertical Temperature Bars */}
          <div
            className={`grid grid-cols-24 items-end gap-[2.5px] sm:gap-[4px] ${
              compactChrome ? 'h-[20px]' : 'h-[22px] sm:h-[34px]'
            }`}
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
            className="mt-1 grid grid-cols-24 font-sans font-medium leading-none tracking-tight tabular-nums transition-colors duration-700 sm:mt-1.5"
            style={{
              color: targetPalette.textSecondary,
              fontSize: compactChrome ? '0.58rem' : 'clamp(0.58rem, 2vw, 0.72rem)',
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
