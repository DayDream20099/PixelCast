import React, {useState} from 'react';
import {ChevronDown} from 'lucide-react';
import type {ScenePalette} from '../lib/palettes';
import {convertTemp} from '../lib/weatherService';
import type {DailyForecast, TemperatureUnit} from '../types/weather';
import {TimelineIcon} from './TimelineIcon';

interface WeeklyForecastProps {
  daily: DailyForecast[];
  unit: TemperatureUnit;
  palette: ScenePalette;
  onCustomizeWidget: () => void;
}

function formatShortDate(isoDate: string): string {
  try {
    const d = new Date(`${isoDate}T12:00:00`);
    return d.toLocaleDateString('en-US', {month: 'short', day: 'numeric'});
  } catch {
    return isoDate.slice(5);
  }
}

function iconForCode(code: number): 'sun' | 'cloud' | 'rain' | 'snow' {
  if ([51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82, 95, 96, 99].includes(code)) return 'rain';
  if ([71, 73, 75, 77, 85, 86].includes(code)) return 'snow';
  if ([2, 3, 45, 48].includes(code)) return 'cloud';
  return 'sun';
}

export const WeeklyForecast: React.FC<WeeklyForecastProps> = ({
  daily,
  unit,
  palette,
  onCustomizeWidget,
}) => {
  const [expandedDate, setExpandedDate] = useState<string | null>(null);

  if (daily.length === 0) return null;

  const weekMin = Math.min(...daily.map((d) => d.tempMinC));
  const weekMax = Math.max(...daily.map((d) => d.tempMaxC));
  const weekSpan = Math.max(1, weekMax - weekMin);
  const wetDays = daily.filter((d) => d.precipProbMax >= 45).length;

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h2
            className="font-display text-base font-semibold"
            style={{color: palette.backdropInk}}
          >
            Weekly forecast
          </h2>
          <p
            className="mt-0.5 text-xs tabular-nums"
            style={{color: palette.backdropMuted}}
          >
            High {convertTemp(weekMax, unit)}° / Low {convertTemp(weekMin, unit)}°
            {' · '}
            {wetDays === 0 ? 'Mostly dry week' : `${wetDays} wet ${wetDays === 1 ? 'day' : 'days'} ahead`}
          </p>
        </div>

        <button
          type="button"
          onClick={onCustomizeWidget}
          className="text-xs font-semibold hover:underline"
          style={{color: palette.backdropInk}}
        >
          Customize home widget →
        </button>
      </div>

      <div
        className="divide-y rounded-2xl px-4 py-1"
        style={{
          backgroundColor: palette.backdropSurface,
          border: `1px solid ${palette.backdropBorder}`,
          borderColor: palette.backdropBorder,
        }}
      >
        {daily.map((day) => {
          const leftPct = ((day.tempMinC - weekMin) / weekSpan) * 100;
          const widthPct = Math.max(8, ((day.tempMaxC - day.tempMinC) / weekSpan) * 100);
          const iconType = iconForCode(day.weatherCode);
          const isOpen = expandedDate === day.date;

          return (
            <div key={day.date} style={{borderColor: palette.backdropBorder}}>
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => setExpandedDate(isOpen ? null : day.date)}
                className="grid w-full grid-cols-[96px_24px_1fr_76px_18px] items-center gap-2 py-3 text-left text-sm transition-opacity hover:opacity-80 focus-visible:outline-none focus-visible:ring-2"
              >
                <div className="min-w-0 leading-tight">
                  <div className="truncate font-medium" style={{color: palette.backdropInk}}>
                    {day.dayName}
                  </div>
                  <div
                    className="truncate text-[11px] tabular-nums"
                    style={{color: palette.backdropMuted}}
                  >
                    {formatShortDate(day.date)}
                  </div>
                </div>

                <div className="flex items-center justify-center">
                  <TimelineIcon type={iconType} color={palette.backdropInk} size={16} />
                </div>

                <div className="flex items-center gap-2.5">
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
                      className="absolute inset-y-0 rounded-full transition-all duration-500"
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
                  <span className="font-semibold" style={{color: palette.backdropInk}}>
                    {convertTemp(day.tempMaxC, unit)}°
                  </span>
                </div>

                <ChevronDown
                  className={`h-3.5 w-3.5 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`}
                  style={{color: palette.backdropMuted}}
                  aria-hidden="true"
                />
              </button>

              {isOpen && (
                <div
                  className="grid grid-cols-2 gap-x-4 gap-y-2 pb-3.5 pl-1 text-xs sm:grid-cols-4"
                  style={{color: palette.backdropMuted}}
                >
                  <div>
                    <span className="block opacity-75">Conditions</span>
                    <span className="font-medium" style={{color: palette.backdropInk}}>
                      {day.conditionLabel}
                    </span>
                  </div>
                  <div>
                    <span className="block opacity-75">
                      {iconType === 'snow' ? 'Snow chance' : 'Rain chance'}
                    </span>
                    <span className="font-mono font-medium tabular-nums" style={{color: palette.backdropInk}}>
                      {day.precipProbMax}%
                    </span>
                  </div>
                  <div>
                    <span className="block opacity-75">Sunrise</span>
                    <span className="font-mono font-medium tabular-nums" style={{color: palette.backdropInk}}>
                      {day.sunrise}
                    </span>
                  </div>
                  <div>
                    <span className="block opacity-75">Sunset</span>
                    <span className="font-mono font-medium tabular-nums" style={{color: palette.backdropInk}}>
                      {day.sunset}
                    </span>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
