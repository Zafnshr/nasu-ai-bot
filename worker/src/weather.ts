import { escapeHtml } from './format.js';

export const AIN_SHAMS_LAT = 30.0766;
export const AIN_SHAMS_LON = 31.2849;
export const CAIRO_TZ = 'Africa/Cairo';

export interface TimeSliceWeather {
  tempC: number;
  feelsLikeC: number;
  rainProbPct: number;
  rainMm: number;
}

export interface AinShamsWeather {
  dateStr: string;
  weatherCode: number;
  conditionEmoji: string;
  conditionLabel: string;
  tempMaxC: number;
  tempMinC: number;
  feelsMaxC: number;
  feelsMinC: number;
  rainProbMaxPct: number;
  rainSumMm: number;
  windMaxKmh: number;
  morning: TimeSliceWeather;
  afternoon: TimeSliceWeather;
  evening: TimeSliceWeather;
  rainWindows: string[];
}

interface OpenMeteoForecastResponse {
  daily?: {
    time?: string[];
    weather_code?: number[];
    temperature_2m_max?: number[];
    temperature_2m_min?: number[];
    apparent_temperature_max?: number[];
    apparent_temperature_min?: number[];
    precipitation_probability_max?: number[];
    precipitation_sum?: number[];
    wind_speed_10m_max?: number[];
  };
  hourly?: {
    time?: string[];
    temperature_2m?: number[];
    apparent_temperature?: number[];
    precipitation_probability?: number[];
    precipitation?: number[];
    weather_code?: number[];
    wind_speed_10m?: number[];
  };
}

export function describeWmoCode(code: number): { emoji: string; label: string } {
  const c = Math.round(Number(code) || 0);
  if (c === 0) return { emoji: '☀️', label: 'Clear sky' };
  if (c === 1) return { emoji: '🌤️', label: 'Mainly clear' };
  if (c === 2) return { emoji: '⛅', label: 'Partly cloudy' };
  if (c === 3) return { emoji: '☁️', label: 'Overcast' };
  if (c === 45 || c === 48) return { emoji: '🌫️', label: 'Foggy' };
  if (c >= 51 && c <= 55) return { emoji: '🌦️', label: 'Light drizzle' };
  if (c === 56 || c === 57) return { emoji: '🌧️', label: 'Freezing drizzle' };
  if (c === 61) return { emoji: '🌧️', label: 'Light rain' };
  if (c === 63) return { emoji: '🌧️', label: 'Moderate rain' };
  if (c === 65) return { emoji: '🌧️', label: 'Heavy rain' };
  if (c === 66 || c === 67) return { emoji: '🌧️', label: 'Freezing rain' };
  if (c >= 71 && c <= 77) return { emoji: '❄️', label: 'Snow' };
  if (c === 80) return { emoji: '🌦️', label: 'Light showers' };
  if (c === 81) return { emoji: '🌦️', label: 'Moderate showers' };
  if (c === 82) return { emoji: '⛈️', label: 'Heavy showers' };
  if (c === 85 || c === 86) return { emoji: '🌨️', label: 'Snow showers' };
  if (c >= 95 && c <= 99) return { emoji: '⛈️', label: 'Thunderstorm' };
  return { emoji: '🌡️', label: 'Mixed conditions' };
}

function summarizeSlice(
  hourly: NonNullable<OpenMeteoForecastResponse['hourly']>,
  hours: number[]
): TimeSliceWeather {
  const temps = hourly.temperature_2m || [];
  const feels = hourly.apparent_temperature || [];
  const probs = hourly.precipitation_probability || [];
  const precips = hourly.precipitation || [];

  const valid = hours.filter((h) => Number.isFinite(temps[h]));
  if (valid.length === 0) {
    return { tempC: 0, feelsLikeC: 0, rainProbPct: 0, rainMm: 0 };
  }

  const avg = (arr: number[], idxs: number[]) =>
    idxs.reduce((acc, idx) => acc + (Number(arr[idx]) || 0), 0) / idxs.length;

  return {
    tempC: Math.round(avg(temps, valid)),
    feelsLikeC: Math.round(avg(feels.length ? feels : temps, valid)),
    rainProbPct: Math.round(Math.max(...valid.map((h) => Number(probs[h]) || 0))),
    rainMm: Number(valid.reduce((acc, h) => acc + (Number(precips[h]) || 0), 0).toFixed(1)),
  };
}

function hasWindowRain(
  hourly: NonNullable<OpenMeteoForecastResponse['hourly']>,
  startHour: number,
  endHour: number
): boolean {
  const probs = hourly.precipitation_probability || [];
  const precips = hourly.precipitation || [];
  for (let h = startHour; h <= endHour; h++) {
    if ((Number(probs[h]) || 0) >= 30 || (Number(precips[h]) || 0) > 0.1) {
      return true;
    }
  }
  return false;
}

export async function fetchAinShamsWeather(timeoutMs = 8000, dayOffset: 0 | 1 = 0): Promise<AinShamsWeather> {
  const url =
    `https://api.open-meteo.com/v1/forecast` +
    `?latitude=${AIN_SHAMS_LAT}` +
    `&longitude=${AIN_SHAMS_LON}` +
    `&timezone=${encodeURIComponent(CAIRO_TZ)}` +
    `&forecast_days=${dayOffset + 1}` +
    `&daily=weather_code,temperature_2m_max,temperature_2m_min,apparent_temperature_max,apparent_temperature_min,precipitation_probability_max,precipitation_sum,wind_speed_10m_max` +
    `&hourly=temperature_2m,apparent_temperature,precipitation_probability,precipitation,weather_code,wind_speed_10m`;

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  let raw: OpenMeteoForecastResponse;
  try {
    const res = await fetch(url, { signal: ctrl.signal });
    if (!res.ok) {
      throw new Error(`Open-Meteo HTTP ${res.status}`);
    }
    raw = (await res.json()) as OpenMeteoForecastResponse;
  } finally {
    clearTimeout(timer);
  }

  const daily = raw.daily;
  const hourly = raw.hourly;
  if (
    !daily ||
    !hourly ||
    !Array.isArray(daily.temperature_2m_max) ||
    daily.temperature_2m_max.length <= dayOffset ||
    !Array.isArray(hourly.temperature_2m) ||
    hourly.temperature_2m.length < (dayOffset + 1) * 22
  ) {
    throw new Error('Open-Meteo returned incomplete forecast data');
  }

  const weatherCode = Number(daily.weather_code?.[dayOffset] ?? 0);
  const { emoji, label } = describeWmoCode(weatherCode);
  const hOff = dayOffset * 24;

  const rainWindows: string[] = [];
  if (hasWindowRain(hourly, hOff + 7, hOff + 11)) rainWindows.push('morning');
  if (hasWindowRain(hourly, hOff + 12, hOff + 17)) rainWindows.push('afternoon');
  if (hasWindowRain(hourly, hOff + 18, hOff + 22)) rainWindows.push('evening');

  return {
    dateStr: String(daily.time?.[dayOffset] || ''),
    weatherCode,
    conditionEmoji: emoji,
    conditionLabel: label,
    tempMaxC: Math.round(Number(daily.temperature_2m_max[dayOffset])),
    tempMinC: Math.round(Number(daily.temperature_2m_min?.[dayOffset] ?? daily.temperature_2m_max[dayOffset])),
    feelsMaxC: Math.round(Number(daily.apparent_temperature_max?.[dayOffset] ?? daily.temperature_2m_max[dayOffset])),
    feelsMinC: Math.round(Number(daily.apparent_temperature_min?.[dayOffset] ?? daily.temperature_2m_min?.[dayOffset] ?? 0)),
    rainProbMaxPct: Math.round(Number(daily.precipitation_probability_max?.[dayOffset] ?? 0)),
    rainSumMm: Number((Number(daily.precipitation_sum?.[dayOffset] ?? 0)).toFixed(1)),
    windMaxKmh: Math.round(Number(daily.wind_speed_10m_max?.[dayOffset] ?? 0)),
    morning: summarizeSlice(hourly, [7, 8, 9].map((h) => h + hOff)),
    afternoon: summarizeSlice(hourly, [13, 14, 15].map((h) => h + hOff)),
    evening: summarizeSlice(hourly, [19, 20, 21].map((h) => h + hOff)),
    rainWindows,
  };
}

export function buildOutfitAdvice(data: AinShamsWeather): string {
  const parts: string[] = [];
  const mornFeels = data.morning.feelsLikeC;
  const aftFeels = data.afternoon.feelsLikeC;
  const swing = Math.max(data.tempMaxC - data.tempMinC, aftFeels - mornFeels);

  if (aftFeels >= 31) {
    parts.push('Very warm — wear light breathable cotton, sunglasses, and keep water with you.');
  } else if (aftFeels >= 27) {
    parts.push('Warm day — light breathable clothes and stay hydrated on campus.');
  } else if (mornFeels < 15 && swing >= 7) {
    parts.push('Cold morning & milder afternoon — dress in layers with a warm hoodie or jacket you can take off later.');
  } else if (aftFeels < 16) {
    parts.push('Cold all day — wear a warm jacket or heavy hoodie over layers.');
  } else if (aftFeels <= 20) {
    parts.push('Cool weather — wear a sweater or light jacket, plus an extra layer for morning/evening.');
  } else if (swing >= 7) {
    parts.push('Cool morning & evening with a pleasant afternoon — wear a light top with an easy outer layer.');
  } else {
    parts.push('Mild weather — comfortable light long-sleeve or t-shirt with a light layer for early morning.');
  }

  if (data.rainProbMaxPct >= 30 || data.rainSumMm >= 0.5) {
    const winStr = data.rainWindows.length > 0 ? ` (${data.rainWindows.join(', ')})` : '';
    parts.push(`Rain likely${winStr} — pack an umbrella and waterproof shoes/jacket.`);
  }

  if (data.windMaxKmh >= 25) {
    parts.push(`Breezy (${data.windMaxKmh} km/h wind) — a wind-resistant outer layer helps between buildings.`);
  }

  return parts.join(' ');
}

export function formatMorningWeatherCard(data: AinShamsWeather, todayLabel: string): string {
  const rainSummary =
    data.rainProbMaxPct >= 30 || data.rainSumMm >= 0.5
      ? `${data.rainProbMaxPct}%${data.rainWindows.length ? ` (${data.rainWindows.join(', ')})` : ''}${data.rainSumMm > 0 ? ` · ${data.rainSumMm} mm` : ''}`
      : `${data.rainProbMaxPct}% (Dry)`;

  const advice = buildOutfitAdvice(data);

  return [
    `${data.conditionEmoji} <b>Ain Shams University Weather</b>`,
    `<i>${escapeHtml(todayLabel)}</i>`,
    '',
    `🌡️ <b>${data.tempMaxC}°C / ${data.tempMinC}°C</b> (feels like ${data.feelsMinC}°–${data.feelsMaxC}°C)`,
    `☁️ ${escapeHtml(data.conditionLabel)}`,
    '',
    `🌅 <b>Morning:</b> ${data.morning.tempC}°C`,
    `☀️ <b>Afternoon:</b> ${data.afternoon.tempC}°C`,
    `🌙 <b>Evening:</b> ${data.evening.tempC}°C`,
    '',
    `☔ <b>Rain:</b> ${escapeHtml(rainSummary)}`,
    `💨 <b>Wind:</b> ${data.windMaxKmh} km/h`,
    '',
    `👕 <b>What to wear:</b>`,
    escapeHtml(advice),
  ].join('\n');
}
