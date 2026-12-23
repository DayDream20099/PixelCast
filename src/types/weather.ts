export type TemperatureUnit = 'C' | 'F';

export type SceneMood =
  | 'mist'
  | 'morning'
  | 'sunny'
  | 'bright'
  | 'cloudy'
  | 'rain'
  | 'storm'
  | 'snow'
  | 'sunset'
  | 'dusk'
  | 'night';

export type TimelineIconType = 'sun' | 'cloud' | 'rain' | 'snow' | 'moon' | 'sunset';

export interface SavedLocation {
  id: string;
  name: string;
  region?: string;
  country: string;
  latitude: number;
  longitude: number;
  timezone: string;
}

export interface HourlyPoint {
  hour: number; // 0..23 in location's local time
  isoTime: string;
  tempC: number;
  apparentTempC: number;
  weatherCode: number;
  precipProb: number;
  precipitationMm: number;
  windKph: number;
  humidity: number;
  cloudCover: number;
  uvIndex: number;
  pressureHpa: number;
  conditionLabel: string;
  mood: SceneMood;
  icon: TimelineIconType;
  isDay: boolean;
  isHatched: boolean; // dithered bar texture in timeline for overcast/rain hours
}

export interface DailyForecast {
  date: string;
  dayName: string;
  weatherCode: number;
  conditionLabel: string;
  tempMaxC: number;
  tempMinC: number;
  precipProbMax: number;
  sunrise: string;
  sunset: string;
}

export interface WeatherData {
  location: SavedLocation;
  currentHour: number; // 0..23 in location's local time
  currentMinute: number;
  currentTempC: number;
  currentApparentC: number;
  currentWeatherCode: number;
  currentCondition: string;
  currentHumidity: number;
  currentWindKph: number;
  currentPressureHpa: number;
  currentUvIndex: number;
  currentPrecipProb: number;
  sunriseHour: number;
  sunriseFormatted: string;
  sunsetHour: number;
  sunsetFormatted: string;
  hourly: HourlyPoint[]; // 24 hours for today
  daily: DailyForecast[]; // 7 days
  fetchedAt: number; // epoch ms
  isFromCache?: boolean;
}

export type AppTab = 'forecast' | 'widget' | 'locations';
export type WidgetSize = 'square' | 'medium' | 'compact';
