import React, {useEffect, useRef, useState} from 'react';
import {SCENE_IMAGES, SCENE_PALETTES} from '../lib/palettes';
import {drawMorphingTemp} from '../lib/pixelFont';
import {convertTemp, formatHourShort} from '../lib/weatherService';
import type {TemperatureUnit, WeatherData} from '../types/weather';
import {TimelineIcon} from './TimelineIcon';

interface MiniWidgetProps {
  weather: WeatherData;
  unit: TemperatureUnit;
  onClick?: () => void;
  selectedHour?: number;
}

/** 2×2 Compact Home Screen Widget using authentic crossfading pixel artwork */
export const CompactWidget: React.FC<MiniWidgetProps> = ({
  weather,
  unit,
  onClick,
  selectedHour,
}) => {
  const hour = selectedHour ?? weather.currentHour;
  const pt = weather.hourly[hour] ?? weather.hourly[0];
  const palette = SCENE_PALETTES[pt.mood];
  const sceneUrl = SCENE_IMAGES[pt.mood];
  const temp = convertTemp(pt.tempC, unit);

  const [prevUrl, setPrevUrl] = useState(sceneUrl);
  const [currUrl, setCurrUrl] = useState(sceneUrl);
  const [visible, setVisible] = useState(true);
  const tempCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (sceneUrl === currUrl) return;
    setPrevUrl(currUrl);
    setCurrUrl(sceneUrl);
    setVisible(false);
    const raf = requestAnimationFrame(() => requestAnimationFrame(() => setVisible(true)));
    return () => cancelAnimationFrame(raf);
  }, [sceneUrl, currUrl]);

  useEffect(() => {
    const c = tempCanvasRef.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, 160, 160);
    ctx.imageSmoothingEnabled = false;
    drawMorphingTemp(ctx, String(temp), String(temp), 1, 152, 12, 2, palette.highlight, palette.ink);
  }, [temp, palette.highlight, palette.ink]);

  return (
    <button
      type="button"
      onClick={onClick}
      className="group relative aspect-square w-full overflow-hidden rounded-[22px] text-left shadow-[0_14px_32px_-12px_rgba(12,20,34,0.35)] transition-all duration-700 hover:scale-[1.015] active:scale-[0.985] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2"
      style={{backgroundColor: palette.ink}}
      aria-label={`${weather.location.name}, ${temp}°, ${pt.conditionLabel}`}
    >
      <img
        src={prevUrl}
        alt=""
        aria-hidden="true"
        draggable={false}
        className="pixelated pointer-events-none absolute inset-0 h-full w-full object-cover"
      />
      <img
        src={currUrl}
        alt=""
        aria-hidden="true"
        draggable={false}
        className="pixelated pointer-events-none absolute inset-0 h-full w-full object-cover transition-opacity duration-900 ease-out"
        style={{opacity: visible ? 1 : 0}}
      />
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[23%] transition-colors duration-900"
        style={{backgroundColor: palette.ink}}
      />
      <canvas
        ref={tempCanvasRef}
        width={160}
        height={160}
        className="pixelated pointer-events-none absolute inset-0 h-full w-full"
      />
      <div className="pointer-events-none absolute inset-x-0 top-0 p-3.5" style={{maxWidth: '62%'}}>
        <div
          className="truncate font-display text-sm font-medium leading-tight"
          style={{color: palette.textPrimary, textShadow: `0 1px 0 ${palette.ink}99`}}
        >
          {weather.location.name}
        </div>
        <div
          className="mt-0.5 truncate text-[11px] leading-tight"
          style={{color: palette.textSecondary, textShadow: `0 1px 0 ${palette.ink}99`}}
        >
          {pt.conditionLabel}
        </div>
      </div>
      <div className="pointer-events-none absolute inset-x-3.5 bottom-3 flex items-center justify-between">
        <span
          className="font-mono text-[11px] font-medium tabular-nums"
          style={{color: palette.textSecondary}}
        >
          {formatHourShort(hour)}
        </span>
        <TimelineIcon type={pt.icon} color={palette.highlight} size={16} />
      </div>
    </button>
  );
};

/** 4×2 Medium Home Screen Widget Strip using authentic crossfading pixel artwork */
export const MediumWidget: React.FC<MiniWidgetProps> = ({
  weather,
  unit,
  onClick,
  selectedHour,
}) => {
  const hour = selectedHour ?? weather.currentHour;
  const pt = weather.hourly[hour] ?? weather.hourly[0];
  const palette = SCENE_PALETTES[pt.mood];
  const sceneUrl = SCENE_IMAGES[pt.mood];
  const temp = convertTemp(pt.tempC, unit);

  const [prevUrl, setPrevUrl] = useState(sceneUrl);
  const [currUrl, setCurrUrl] = useState(sceneUrl);
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    if (sceneUrl === currUrl) return;
    setPrevUrl(currUrl);
    setCurrUrl(sceneUrl);
    setVisible(false);
    const raf = requestAnimationFrame(() => requestAnimationFrame(() => setVisible(true)));
    return () => cancelAnimationFrame(raf);
  }, [sceneUrl, currUrl]);

  const nextHours = Array.from({length: 5}, (_, i) => weather.hourly[(hour + i + 1) % 24]);
  const today = weather.daily[0];

  return (
    <button
      type="button"
      onClick={onClick}
      className="relative flex w-full overflow-hidden rounded-[22px] text-left shadow-[0_14px_32px_-12px_rgba(12,20,34,0.35)] transition-all duration-700 hover:scale-[1.01] active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2"
      style={{backgroundColor: palette.ink, aspectRatio: '2.15 / 1'}}
      aria-label={`${weather.location.name} medium home widget`}
    >
      {/* Left live pixel scene crop */}
      <div className="relative h-full w-[45%] shrink-0 overflow-hidden">
        <img
          src={prevUrl}
          alt=""
          aria-hidden="true"
          draggable={false}
          className="pixelated absolute inset-0 h-full w-full object-cover object-center"
        />
        <img
          src={currUrl}
          alt=""
          aria-hidden="true"
          draggable={false}
          className="pixelated absolute inset-0 h-full w-full object-cover object-center transition-opacity duration-900 ease-out"
          style={{opacity: visible ? 1 : 0}}
        />
        <div
          className="pointer-events-none absolute inset-y-0 right-0 w-10 transition-colors duration-900"
          style={{background: `linear-gradient(to right, transparent, ${palette.ink})`}}
        />
      </div>

      {/* Right clean weather readout */}
      <div className="flex flex-1 flex-col justify-between p-4 pl-2 sm:p-5 sm:pl-2">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div
              className="truncate font-display text-base font-semibold leading-tight transition-colors duration-700 sm:text-lg"
              style={{color: palette.textPrimary}}
            >
              {weather.location.name}
            </div>
            <div
              className="mt-0.5 truncate text-xs transition-colors duration-700"
              style={{color: palette.textSecondary}}
            >
              {pt.conditionLabel}
              {today
                ? ` · H:${convertTemp(today.tempMaxC, unit)}° L:${convertTemp(today.tempMinC, unit)}°`
                : ''}
            </div>
          </div>
          <div
            className="shrink-0 font-mono text-3xl font-semibold leading-none tracking-tight tabular-nums transition-colors duration-700 sm:text-4xl"
            style={{color: palette.highlight}}
          >
            {temp}°
          </div>
        </div>

        {/* Next 5 hours row */}
        <div className="grid grid-cols-5 gap-1 pt-2">
          {nextHours.map((nh) => (
            <div key={nh.hour} className="flex flex-col items-center gap-1">
              <span
                className="text-[10px] font-medium tabular-nums transition-colors duration-700"
                style={{color: palette.textSecondary}}
              >
                {nh.hour === 0 ? '12a' : nh.hour === 12 ? '12p' : nh.hour > 12 ? `${nh.hour - 12}p` : `${nh.hour}a`}
              </span>
              <TimelineIcon type={nh.icon} color={palette.highlight} size={14} />
              <span
                className="font-mono text-[11px] font-medium tabular-nums transition-colors duration-700"
                style={{color: palette.textPrimary}}
              >
                {convertTemp(nh.tempC, unit)}°
              </span>
            </div>
          ))}
        </div>
      </div>
    </button>
  );
};
