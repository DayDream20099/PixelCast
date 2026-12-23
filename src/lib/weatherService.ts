import type {
  DailyForecast,
  HourlyPoint,
  SavedLocation,
  SceneMood,
  TemperatureUnit,
  TimelineIconType,
  WeatherData,
} from '../types/weather';

export const DEFAULT_LOCATION: SavedLocation = {
  id: 'srinagar-in',
  name: 'Srinagar',
  region: 'Jammu and Kashmir',
  country: 'India',
  latitude: 34.0837,
  longitude: 74.7973,
  timezone: 'Asia/Kolkata',
};

export const POPULAR_LOCATIONS: SavedLocation[] = [
  DEFAULT_LOCATION,
  {
    id: 'glen-orrin-gb',
    name: 'Glen Orrin',
    region: 'Scottish Highlands',
    country: 'United Kingdom',
    latitude: 57.4748,
    longitude: -4.7834,
    timezone: 'Europe/London',
  },
  {
    id: 'reykjavik-is',
    name: 'Reykjavik',
    region: 'Capital Region',
    country: 'Iceland',
    latitude: 64.1466,
    longitude: -21.9426,
    timezone: 'Atlantic/Reykjavik',
  },
  {
    id: 'tokyo-jp',
    name: 'Tokyo',
    region: 'Kanto',
    country: 'Japan',
    latitude: 35.6762,
    longitude: 139.6503,
    timezone: 'Asia/Tokyo',
  },
  {
    id: 'new-york-us',
    name: 'New York',
    region: 'New York',
    country: 'United States',
    latitude: 40.7128,
    longitude: -74.006,
    timezone: 'America/New_York',
  },
  {
    id: 'zurich-ch',
    name: 'Zurich',
    region: 'Zurich',
    country: 'Switzerland',
    latitude: 47.3769,
    longitude: 8.5417,
    timezone: 'Europe/Zurich',
  },
  {
    id: 'san-francisco-us',
    name: 'San Francisco',
    region: 'California',
    country: 'United States',
    latitude: 37.7749,
    longitude: -122.4194,
    timezone: 'America/Los_Angeles',
  },
];

const CACHE_PREFIX = 'pixelcast_weather_v1_';

export function convertTemp(tempC: number, unit: TemperatureUnit): number {
  return unit === 'F' ? Math.round((tempC * 9) / 5 + 32) : Math.round(tempC);
}

export function formatHourShort(hour: number): string {
  if (hour === 0) return '12 am';
  if (hour === 12) return 'Noon';
  if (hour < 12) return `${hour} am`;
  return `${hour - 12} pm`;
}

export function formatTimeFromIso(iso: string): string {
  // iso format: "2026-12-23T20:02"
  const timePart = iso.split('T')[1];
  if (!timePart) return '';
  const [hhStr, mmStr] = timePart.split(':');
  const hh = parseInt(hhStr, 10);
  const mm = mmStr || '00';
  const period = hh >= 12 ? 'pm' : 'am';
  const h12 = hh % 12 === 0 ? 12 : hh % 12;
  return `${h12}:${mm} ${period}`;
}

export function parseHourFromIso(iso: string): number {
  const timePart = iso.split('T')[1];
  if (!timePart) return 12;
  const hh = parseInt(timePart.split(':')[0], 10);
  return Number.isNaN(hh) ? 12 : hh;
}

export function getWmoDescription(code: number, hour: number, isDay: boolean): string {
  if (code === 0) {
    if (!isDay) return 'Clear night';
    if (hour <= 8) return 'Clear morning';
    return 'Sunny';
  }
  if (code === 1) {
    if (!isDay) return 'Clear night';
    if (hour <= 8) return 'Morning light';
    return 'Mostly sunny';
  }
  if (code === 2) {
    if (!isDay) return 'Partly cloudy';
    if (hour <= 8) return 'Morning mist';
    return 'Clouding over';
  }
  if (code === 3) {
    if (!isDay) return 'Cloudy night';
    return 'Overcast';
  }
  if (code === 45 || code === 48) {
    return hour <= 10 ? 'Morning mist' : 'Foggy';
  }
  if (code === 51 || code === 53 || code === 55) return 'Light drizzle';
  if (code === 56 || code === 57) return 'Freezing drizzle';
  if (code === 61) return 'Light rain';
  if (code === 63) return 'Rain';
  if (code === 65) return 'Heavy rain';
  if (code === 66 || code === 67) return 'Freezing rain';
  if (code === 71) return 'Light snow';
  if (code === 73) return 'Snowfall';
  if (code === 75) return 'Heavy snow';
  if (code === 77) return 'Snow flurries';
  if (code === 80) return 'Rain showers';
  if (code === 81) return 'Steady rain';
  if (code === 82) return 'Heavy rain';
  if (code === 85 || code === 86) return 'Snow showers';
  if (code === 95) return 'Thunderstorm';
  if (code === 96 || code === 99) return 'Storm & hail';
  return isDay ? 'Partly cloudy' : 'Clear night';
}

export function classifyMood(
  code: number,
  hour: number,
  sunriseHour: number,
  sunsetHour: number,
  precipMm: number
): {mood: SceneMood; icon: TimelineIconType; isHatched: boolean} {
  const isRainy =
    [51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82].includes(code) || precipMm >= 0.1;
  const isStorm = [95, 96, 99].includes(code);
  const isSnow = [71, 73, 75, 77, 85, 86].includes(code);
  const isFog = [45, 48].includes(code);
  const isCloudy = [2, 3].includes(code);

  const isNight = hour < sunriseHour || hour >= sunsetHour + 2;
  const isSunsetWindow = hour === sunsetHour;
  const isDuskWindow = hour === sunsetHour + 1;
  const isDawnWindow = hour >= sunriseHour && hour <= sunriseHour + 1;

  if (isStorm) return {mood: 'storm', icon: 'rain', isHatched: true};
  if (isSnow) return {mood: 'snow', icon: 'snow', isHatched: true};
  if (isRainy) return {mood: 'rain', icon: 'rain', isHatched: true};
  if (isNight) return {mood: 'night', icon: 'moon', isHatched: false};
  if (isSunsetWindow) return {mood: 'sunset', icon: 'sunset', isHatched: false};
  if (isDuskWindow) return {mood: 'dusk', icon: 'moon', isHatched: false};
  if (isFog || isDawnWindow) return {mood: 'mist', icon: 'sun', isHatched: isFog};
  if (hour === sunsetHour - 1 && (code === 0 || code === 1 || code === 2)) {
    return {mood: 'bright', icon: 'sun', isHatched: code === 2};
  }
  if (isCloudy) {
    return {
      mood: 'cloudy',
      icon: code === 3 ? 'cloud' : 'sun',
      isHatched: code === 3,
    };
  }
  if (hour <= 10) return {mood: 'morning', icon: 'sun', isHatched: false};
  return {mood: 'sunny', icon: 'sun', isHatched: false};
}

function getLocalClock(timezone: string): {hour: number; minute: number} {
  try {
    const formatter = new Intl.DateTimeFormat('en-GB', {
      timeZone: timezone,
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
    const parts = formatter.formatToParts(new Date());
    const h = parseInt(parts.find((p) => p.type === 'hour')?.value ?? '12', 10);
    const m = parseInt(parts.find((p) => p.type === 'minute')?.value ?? '0', 10);
    return {hour: h === 24 ? 0 : h, minute: m};
  } catch {
    const now = new Date();
    return {hour: now.getHours(), minute: now.getMinutes()};
  }
}

function getDayName(isoDate: string, idx: number): string {
  if (idx === 0) return 'Today';
  try {
    const date = new Date(`${isoDate}T12:00:00`);
    return date.toLocaleDateString('en-US', {weekday: 'short'});
  } catch {
    return isoDate.slice(5);
  }
}

export function getCachedWeather(locationId: string): WeatherData | null {
  try {
    const raw = localStorage.getItem(`${CACHE_PREFIX}${locationId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as WeatherData;
    return {...parsed, isFromCache: true};
  } catch {
    return null;
  }
}

function saveCachedWeather(data: WeatherData): void {
  try {
    localStorage.setItem(`${CACHE_PREFIX}${data.location.id}`, JSON.stringify(data));
  } catch {
    // ignore storage quota errors
  }
}

export async function fetchWeather(location: SavedLocation): Promise<WeatherData> {
  const params = new URLSearchParams({
    latitude: location.latitude.toFixed(4),
    longitude: location.longitude.toFixed(4),
    timezone: location.timezone || 'auto',
    forecast_days: '7',
    current:
      'temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,cloud_cover,surface_pressure,wind_speed_10m,is_day',
    hourly:
      'temperature_2m,apparent_temperature,relative_humidity_2m,precipitation_probability,precipitation,weather_code,surface_pressure,cloud_cover,wind_speed_10m,uv_index,is_day',
    daily:
      'weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,precipitation_probability_max',
  });

  const url = `https://api.open-meteo.com/v1/forecast?${params.toString()}`;

  try {
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`Weather API error (${response.status})`);
    }
    const json = await response.json();

    const tz: string = json.timezone || location.timezone || 'UTC';
    const localClock = getLocalClock(tz);

    const sunriseIso: string = json.daily?.sunrise?.[0] ?? '2026-01-01T07:00';
    const sunsetIso: string = json.daily?.sunset?.[0] ?? '2026-01-01T19:00';
    const sunriseHour = Math.max(4, Math.min(10, parseHourFromIso(sunriseIso)));
    const sunsetHour = Math.max(15, Math.min(22, parseHourFromIso(sunsetIso)));
    const sunriseFormatted = formatTimeFromIso(sunriseIso);
    const sunsetFormatted = formatTimeFromIso(sunsetIso);

    const hourlyTimes: string[] = json.hourly?.time ?? [];
    const hourly: HourlyPoint[] = [];

    for (let h = 0; h < 24; h++) {
      const code = json.hourly?.weather_code?.[h] ?? 0;
      const precipMm = json.hourly?.precipitation?.[h] ?? 0;
      const isDay = h >= sunriseHour && h < sunsetHour + 1;
      const {mood, icon, isHatched} = classifyMood(code, h, sunriseHour, sunsetHour, precipMm);

      let conditionLabel = getWmoDescription(code, h, isDay);
      if (h === sunsetHour && mood === 'sunset') {
        conditionLabel = `Sunset ${sunsetFormatted}`;
      } else if (h === sunriseHour && mood === 'mist') {
        conditionLabel = `Sunrise ${sunriseFormatted}`;
      } else if (mood === 'bright') {
        conditionLabel = 'Bright spells';
      }

      hourly.push({
        hour: h,
        isoTime: hourlyTimes[h] ?? '',
        tempC: json.hourly?.temperature_2m?.[h] ?? 10,
        apparentTempC: json.hourly?.apparent_temperature?.[h] ?? 10,
        weatherCode: code,
        precipProb: json.hourly?.precipitation_probability?.[h] ?? 0,
        precipitationMm: precipMm,
        windKph: json.hourly?.wind_speed_10m?.[h] ?? 0,
        humidity: json.hourly?.relative_humidity_2m?.[h] ?? 50,
        cloudCover: json.hourly?.cloud_cover?.[h] ?? 0,
        uvIndex: json.hourly?.uv_index?.[h] ?? 0,
        pressureHpa: json.hourly?.surface_pressure?.[h] ?? 1013,
        conditionLabel,
        mood,
        icon,
        isDay,
        isHatched,
      });
    }

    const dailyDates: string[] = json.daily?.time ?? [];
    const daily: DailyForecast[] = dailyDates.slice(0, 7).map((dateStr, idx) => {
      const code = json.daily?.weather_code?.[idx] ?? 0;
      return {
        date: dateStr,
        dayName: getDayName(dateStr, idx),
        weatherCode: code,
        conditionLabel: getWmoDescription(code, 12, true),
        tempMaxC: json.daily?.temperature_2m_max?.[idx] ?? 12,
        tempMinC: json.daily?.temperature_2m_min?.[idx] ?? 6,
        precipProbMax: json.daily?.precipitation_probability_max?.[idx] ?? 0,
        sunrise: formatTimeFromIso(json.daily?.sunrise?.[idx] ?? sunriseIso),
        sunset: formatTimeFromIso(json.daily?.sunset?.[idx] ?? sunsetIso),
      };
    });

    const curHourData = hourly[localClock.hour] ?? hourly[0];
    const currentCode = json.current?.weather_code ?? curHourData.weatherCode;
    const isCurrentlyDay = Boolean(json.current?.is_day ?? curHourData.isDay);

    const data: WeatherData = {
      location: {...location, timezone: tz},
      currentHour: localClock.hour,
      currentMinute: localClock.minute,
      currentTempC: json.current?.temperature_2m ?? curHourData.tempC,
      currentApparentC: json.current?.apparent_temperature ?? curHourData.apparentTempC,
      currentWeatherCode: currentCode,
      currentCondition: getWmoDescription(currentCode, localClock.hour, isCurrentlyDay),
      currentHumidity: json.current?.relative_humidity_2m ?? curHourData.humidity,
      currentWindKph: json.current?.wind_speed_10m ?? curHourData.windKph,
      currentPressureHpa: json.current?.surface_pressure ?? curHourData.pressureHpa,
      currentUvIndex: curHourData.uvIndex,
      currentPrecipProb: curHourData.precipProb,
      sunriseHour,
      sunriseFormatted,
      sunsetHour,
      sunsetFormatted,
      hourly,
      daily,
      fetchedAt: Date.now(),
      isFromCache: false,
    };

    saveCachedWeather(data);
    return data;
  } catch (err) {
    const cached = getCachedWeather(location.id);
    if (cached) return cached;
    throw err;
  }
}

export async function searchLocations(query: string): Promise<SavedLocation[]> {
  const trimmed = query.trim();
  if (trimmed.length < 2) return [];
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(trimmed)}&count=8&language=en&format=json`;
  const response = await fetch(url);
  if (!response.ok) return [];
  const json = await response.json();
  if (!Array.isArray(json.results)) return [];
  return json.results.map(
    (item: {
      id: number;
      name: string;
      admin1?: string;
      country?: string;
      latitude: number;
      longitude: number;
      timezone?: string;
    }) => ({
      id: `om-${item.id}`,
      name: item.name,
      region: item.admin1,
      country: item.country || '',
      latitude: item.latitude,
      longitude: item.longitude,
      timezone: item.timezone || 'auto',
    })
  );
}

export async function reverseGeocode(lat: number, lon: number): Promise<SavedLocation> {
  const fallback: SavedLocation = {
    id: `gps-${lat.toFixed(2)}-${lon.toFixed(2)}`,
    name: 'My Location',
    country: `${lat.toFixed(2)}°, ${lon.toFixed(2)}°`,
    latitude: lat,
    longitude: lon,
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'auto',
  };
  try {
    const res = await fetch(
      `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=en`
    );
    if (!res.ok) return fallback;
    const data = await res.json();
    const cityName = data.city || data.locality || data.principalSubdivision || 'My Location';
    return {
      ...fallback,
      name: cityName,
      region: data.principalSubdivision || undefined,
      country: data.countryName || '',
    };
  } catch {
    return fallback;
  }
}
