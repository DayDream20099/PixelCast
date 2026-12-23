import {hexToRgb, rgbToHex, type ScenePalette} from './palettes';
import type {SceneMood} from '../types/weather';

const W = 160;
const LAKE_TOP_Y = 89;
const BANK_Y = 123;

const BAYER4 = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];

function bayer(x: number, y: number): number {
  return BAYER4[(y | 0) & 3][(x | 0) & 3] / 16;
}

function hash(n: number): number {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function snapHalf(v: number): number {
  return Math.round(v * 2) * 0.5;
}

const MAX_RAIN = 180;
const MAX_RIPPLES = 30;
const MAX_SNOW = 185;
const MAX_STARS = 22;

const RAIN_POOL = Array.from({length: MAX_RAIN}, (_, i) => {
  const layer = i % 3;
  return {
    x: hash(i * 11.3 + 1.7) * (W + 100),
    y: hash(i * 17.7 + 3.1) * BANK_Y,
    len:
      layer === 0
        ? 6 + hash(i * 23.1) * 4
        : layer === 1
        ? 9 + hash(i * 23.1) * 5
        : 13 + hash(i * 23.1) * 6,
    speed:
      layer === 0
        ? 105 + hash(i * 29.3) * 28
        : layer === 1
        ? 148 + hash(i * 29.3) * 34
        : 196 + hash(i * 29.3) * 42,
    alpha: layer === 0 ? 0.55 : layer === 1 ? 0.82 : 0.98,
    thickness: layer === 2 ? 1.3 : layer === 1 ? 0.95 : 0.7,
    layer,
  };
});

const RIPPLE_POOL = Array.from({length: MAX_RIPPLES}, (_, i) => ({
  x: 6 + hash(i * 31.7) * (W - 12),
  y: LAKE_TOP_Y + 2 + Math.floor(hash(i * 37.9) * (BANK_Y - LAKE_TOP_Y - 5)),
  period: 0.65 + hash(i * 41.3) * 0.55,
  phase: hash(i * 43.1),
  maxR: 4.5 + hash(i * 47.9) * 5.5,
  // Gentle drift matching the slow calm water current
  driftSpeed: (i % 3 === 0 ? 1.1 : 0.85) * (2.2 + hash(i * 53.3) * 2.4),
}));

const SNOW_POOL = Array.from({length: MAX_SNOW}, (_, i) => {
  const layer = i % 3;
  return {
    x: hash(i * 7.3 + 0.4) * W,
    y: hash(i * 13.9 + 2.2) * BANK_Y,
    speed:
      layer === 0
        ? 9 + hash(i * 19.1) * 6
        : layer === 1
        ? 15 + hash(i * 19.1) * 9
        : 24 + hash(i * 19.1) * 12,
    driftFreq: 0.8 + hash(i * 23.7) * 1.4,
    driftAmp:
      layer === 0
        ? 3 + hash(i * 27.1) * 3
        : layer === 1
        ? 5 + hash(i * 27.1) * 5
        : 8 + hash(i * 27.1) * 6,
    phase: hash(i * 31.3) * Math.PI * 2,
    size: layer === 2 ? 2 : 1,
    fluffy: layer === 2 && i % 9 === 0,
    alpha: layer === 0 ? 0.6 : layer === 1 ? 0.84 : 0.98,
  };
});

const STAR_POOL = Array.from({length: MAX_STARS}, (_, i) => ({
  x: 10 + Math.floor(hash(i * 3.7) * (W - 20)),
  y: 6 + Math.floor(hash(i * 5.9) * 54),
  phase: hash(i * 9.1) * Math.PI * 2,
}));

// Calm, slow continuous water current bands drifting gently across the lake
const CURRENT_BANDS = Array.from({length: 16}, (_, i) => ({
  y: LAKE_TOP_Y + 0.5 + (i / 16) * (BANK_Y - LAKE_TOP_Y - 1.5),
  baseX: hash(i * 15.7 + 2.3) * (W + 40),
  width: 24 + hash(i * 21.3) * 28,
  speed: 2.6 + (i / 16) * 2.0 + hash(i * 27.9) * 1.2,
  phase: hash(i * 9.7) * Math.PI * 2,
  height: i > 8 ? 1.5 : 1,
}));

// Smooth, slow wave crests & troughs gently gliding across the lake with subtle perspective
const WATER_WAVES = Array.from({length: 34}, (_, i) => {
  const depthNorm = i / 34;
  return {
    y: LAKE_TOP_Y + 0.5 + depthNorm * (BANK_Y - LAKE_TOP_Y - 1.5),
    baseX: hash(i * 19.3) * (W + 30),
    width: 9 + depthNorm * 8 + hash(i * 23.7) * 12,
    speed: 3.0 + depthNorm * 3.4 + hash(i * 31.1) * 1.6,
    dir: i % 5 === 0 ? -1 : 1,
    phase: hash(i * 13.7) * Math.PI * 2,
  };
});

// Subtle wind-driven rain mist skimming across the lake during rain/storm
const SPRAY_POOL = Array.from({length: 12}, (_, i) => ({
  y: LAKE_TOP_Y + 2 + hash(i * 11.1) * (BANK_Y - LAKE_TOP_Y - 5),
  baseX: hash(i * 17.3) * (W + 30),
  width: 14 + hash(i * 29.9) * 18,
  speed: 14 + hash(i * 37.1) * 10,
  phase: hash(i * 41.9) * Math.PI * 2,
}));

export interface PrecipIntensity {
  rainCount: number;
  rippleCount: number;
  rainSpeedScale: number;
  snowCount: number;
  snowSpeedScale: number;
  snowHazeAlpha: number;
  windSlope: number;
}

export function computePrecipIntensity(
  mood: SceneMood,
  weatherCode: number,
  precipitationMm: number,
  windKph: number
): PrecipIntensity {
  const windSlope = Math.max(0.18, Math.min(0.68, 0.22 + windKph / 55));

  let rainCount = 0;
  let rippleCount = 0;
  let rainSpeedScale = 1;

  const isRainMood = mood === 'rain' || mood === 'storm';
  const isWetOvercast = mood === 'cloudy' && precipitationMm > 0;

  if (isRainMood || isWetOvercast) {
    const isDrizzle = [51, 53, 55, 56, 57].includes(weatherCode);
    const isHeavyCode = [65, 67, 82, 95, 96, 99].includes(weatherCode);
    const isModCode = [63, 81].includes(weatherCode);

    const baseLevel =
      mood === 'storm'
        ? 0.96
        : isHeavyCode
        ? 0.85
        : isModCode
        ? 0.64
        : isDrizzle
        ? 0.36
        : isWetOvercast
        ? 0.28
        : 0.54;
    const mmBoost = Math.min(1, precipitationMm / 6.0);
    const intensity = Math.max(baseLevel, mmBoost);

    rainCount = Math.round(42 + intensity * (MAX_RAIN - 42));
    rippleCount = Math.round(8 + intensity * (MAX_RIPPLES - 8));
    rainSpeedScale = 0.92 + intensity * 0.58;
  }

  let snowCount = 0;
  let snowSpeedScale = 1;
  let snowHazeAlpha = 0;

  if (mood === 'snow') {
    const isHeavySnow = [75, 86].includes(weatherCode);
    const isModSnow = [73, 85].includes(weatherCode);
    const isFlurries = [77].includes(weatherCode);

    const baseSnow = isHeavySnow ? 0.85 : isModSnow ? 0.52 : isFlurries ? 0.24 : 0.38;
    const mmSnow = Math.min(1, precipitationMm / 3.5);
    const intensity = Math.max(baseSnow, mmSnow);

    snowCount = Math.round(28 + intensity * (MAX_SNOW - 28));
    snowSpeedScale = 0.8 + intensity * 0.85;
    snowHazeAlpha = 0.05 + intensity * 0.16;
  }

  return {
    rainCount,
    rippleCount,
    rainSpeedScale,
    snowCount,
    snowSpeedScale,
    snowHazeAlpha,
    windSlope,
  };
}

/**
 * Computes normalized night progress (0 = moonrise after sunset, 0.5 = midnight zenith, 1 = moonset before sunrise).
 */
export function getNightMoonProgress(hour: number, sunriseHour: number, sunsetHour: number): number {
  const start = (sunsetHour + 1) % 24;
  const end = sunriseHour % 24;
  const totalNightHours = ((end - start + 24) % 24) || 12;
  const elapsed = (hour - start + 24) % 24;
  if (elapsed <= totalNightHours) {
    return Math.max(0, Math.min(1, elapsed / totalNightHours));
  }
  // Fallback clamp if called right on dusk edge
  return elapsed > 12 ? 0 : 1;
}

/**
 * Computes normalized daytime sun progress:
 * 0 = dawn (left sky), 0.5 = noon (middle zenith), 1 = sunset (right sky).
 */
export function getDaySunProgress(hour: number, sunriseHour: number, sunsetHour: number): number {
  const span = Math.max(1, sunsetHour - sunriseHour);
  if (hour <= sunriseHour) return 0;
  if (hour >= sunsetHour) return 1;
  return Math.max(0, Math.min(1, (hour - sunriseHour) / span));
}

function mixHex(a: string, b: string, t: number): string {
  const c = Math.max(0, Math.min(1, t));
  const ar = hexToRgb(a);
  const br = hexToRgb(b);
  return rgbToHex([
    ar[0] + (br[0] - ar[0]) * c,
    ar[1] + (br[1] - ar[1]) * c,
    ar[2] + (br[2] - ar[2]) * c,
  ]);
}

/**
 * Smoothly shifts sun disc, halo, and lake reflection shade across the day arc:
 * dawn (rose-peach) -> morning (soft cream) -> noon (bright ivory) -> bright spells (golden amber) -> sunset (fiery orange-gold)
 */
export function getSunShade(sunProgress: number): {
  disc: string;
  halo: string;
  reflect: string;
} {
  const p = Math.max(0, Math.min(1, sunProgress));
  const stops = [
    {at: 0.0, disc: '#FFD3B0', halo: '#F69D88', reflect: '#FFC5A1'},
    {at: 0.25, disc: '#FFF0C2', halo: '#FDE1A0', reflect: '#FFE9A8'},
    {at: 0.5, disc: '#FFFCE8', halo: '#F8F2D6', reflect: '#FFF7DA'},
    {at: 0.78, disc: '#FFE084', halo: '#F2B954', reflect: '#FFD26E'},
    {at: 1.0, disc: '#FFBA54', halo: '#EC7838', reflect: '#FFA648'},
  ];
  for (let i = 0; i < stops.length - 1; i++) {
    const s0 = stops[i];
    const s1 = stops[i + 1];
    if (p >= s0.at && p <= s1.at) {
      const local = (p - s0.at) / Math.max(0.001, s1.at - s0.at);
      return {
        disc: mixHex(s0.disc, s1.disc, local),
        halo: mixHex(s0.halo, s1.halo, local),
        reflect: mixHex(s0.reflect, s1.reflect, local),
      };
    }
  }
  return stops[stops.length - 1];
}

/**
 * Returns 0..1 inverted-flash level during thunderstorm lightning strikes (double-crack flicker).
 */
export function getStormFlashLevel(
  timeSec: number,
  mood: SceneMood,
  suppressFlash = false
): number {
  if (mood !== 'storm' || suppressFlash) return 0;
  const cycle = timeSec % 4.6;
  if (cycle >= 3.25 && cycle < 3.43) return 1;
  if (cycle >= 3.43 && cycle < 3.5) return 0.3;
  if (cycle >= 3.56 && cycle < 3.68) return 0.9;
  if (cycle >= 3.68 && cycle < 3.82) return 1 - (cycle - 3.68) / 0.14;
  return 0;
}

const MOTES_POOL = Array.from({length: 22}, (_, i) => ({
  x: 10 + hash(i * 17.3) * (W - 20),
  y: 12 + hash(i * 23.1) * (BANK_Y - 18),
  speedX: 2.2 + hash(i * 29.7) * 2.8,
  speedY: -1.4 - hash(i * 31.3) * 1.8,
  phase: hash(i * 11.9) * Math.PI * 2,
  size: i % 4 === 0 ? 1.4 : 0.9,
}));

export interface DrawOverlayParams {
  ctx: CanvasRenderingContext2D;
  mood: SceneMood;
  weatherCode: number;
  precipitationMm: number;
  windKph: number;
  palette: ScenePalette;
  timeSec: number;
  /** Smoothly interpolated moon progress along the night semicircle (0..1) */
  moonProgress?: number;
  /** Smoothly interpolated sun progress along the day arc (0=dawn left, 0.5=noon middle, 1=sunset right) */
  sunProgress?: number;
  suppressFlash?: boolean;
  densityMultiplier?: number;
}

function drawWaterWaves(
  ctx: CanvasRenderingContext2D,
  palette: ScenePalette,
  t: number,
  isNightScene: boolean,
  isRainActive: boolean,
  windBoost: number,
  dayCrestColor: string | null
): void {
  const speedMul = (isRainActive ? 1.15 : 1.0) * (0.85 + Math.min(0.3, windBoost * 0.1));
  const waveAlpha = isRainActive ? 0.42 : isNightScene ? 0.36 : 0.52;

  // Soft wide continuous current bands gliding slowly across the lake
  for (let i = 0; i < CURRENT_BANDS.length; i++) {
    const b = CURRENT_BANDS[i];
    const span = W + b.width + 12;
    const raw = b.baseX + t * b.speed * speedMul + Math.sin(t * 0.75 + b.phase) * 2.5;
    const x = ((raw % span) + span) % span - b.width - 6;
    const edgeFade = Math.min(
      1,
      Math.max(0, (x + b.width) / 14),
      Math.max(0, (W + 6 - x) / 14)
    );
    const pulse = 0.68 + 0.32 * Math.sin(t * 1.1 + b.phase);

    ctx.fillStyle = palette.waterDeep;
    ctx.globalAlpha = waveAlpha * (isNightScene ? 0.34 : 0.42) * edgeFade * pulse;
    ctx.fillRect(x, snapHalf(b.y + 1), b.width, b.height);

    ctx.fillStyle = isNightScene
      ? '#D7E8FA'
      : isRainActive
      ? '#E8F3F5'
      : dayCrestColor ?? palette.highlight;
    ctx.globalAlpha = waveAlpha * 0.34 * edgeFade * pulse;
    ctx.fillRect(x + 2, snapHalf(b.y), b.width * 0.78, 0.85);
  }

  // Smooth slow gliding wave crests & troughs (clearly visible in BOTH day and night!)
  for (let i = 0; i < WATER_WAVES.length; i++) {
    const w = WATER_WAVES[i];
    const span = W + w.width + 10;
    const drift =
      w.baseX +
      Math.sin(t * 0.9 + w.phase) * 2.6 +
      t * w.speed * w.dir * speedMul;
    const x = ((drift % span) + span) % span - w.width - 5;
    const edgeFade = Math.min(
      1,
      Math.max(0, (x + w.width) / 12),
      Math.max(0, (W + 5 - x) / 12)
    );
    const breath = 0.5 + 0.5 * Math.sin(t * 1.4 + w.phase);
    const crestW = Math.max(4.5, w.width * (0.65 + breath * 0.35));

    // Strong dark trough underneath so daytime water ripples pop clearly
    ctx.fillStyle = palette.waterDeep;
    ctx.globalAlpha = waveAlpha * (isNightScene ? 0.52 : 0.62) * edgeFade;
    ctx.fillRect(x - 0.5, snapHalf(w.y + 1), crestW + 1, 1.0);

    // Bright moving crest tinted to the current sun shade during the day
    ctx.fillStyle = isNightScene
      ? '#E3EFFC'
      : isRainActive
      ? '#F4F9F7'
      : dayCrestColor ?? palette.highlight;
    ctx.globalAlpha = waveAlpha * (0.58 + breath * 0.42) * edgeFade;
    ctx.fillRect(x, snapHalf(w.y), crestW, 0.95);
  }

  ctx.globalAlpha = 1;
}

function drawLightningBolt(
  ctx: CanvasRenderingContext2D,
  timeSec: number,
  flashLevel: number
): void {
  const strikeIdx = Math.floor(timeSec / 4.6);
  const startX = 76 + Math.round((hash(strikeIdx * 9.3) - 0.5) * 34);
  // Jagged iconic forked diagonal bolt matching the video thunderstorm frame
  const mainPts: [number, number][] = [
    [startX + 10, 4],
    [startX - 2, 22],
    [startX + 8, 26],
    [startX - 10, 48],
    [startX + 1, 52],
    [startX - 14, 78],
  ];
  const branchPts: [number, number][] = [
    [startX - 2, 22],
    [startX - 14, 34],
    [startX - 10, 40],
  ];
  const branch2: [number, number][] = [
    [startX - 10, 48],
    [startX + 4, 62],
    [startX + 1, 70],
  ];

  // Outer electric glow
  ctx.lineCap = 'square';
  ctx.lineJoin = 'miter';
  ctx.strokeStyle = flashLevel > 0.6 ? '#2C424B' : '#FFFDE0';
  ctx.globalAlpha = Math.min(1, flashLevel * 0.55);
  ctx.lineWidth = 4.2;
  ctx.beginPath();
  mainPts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.stroke();

  // Sharp jagged lightning core
  ctx.strokeStyle = flashLevel > 0.6 ? '#14232A' : '#FFFFFF';
  ctx.globalAlpha = Math.min(1, flashLevel * 1.15);
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  mainPts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.stroke();

  // Forked side branches
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  branchPts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.stroke();

  ctx.beginPath();
  branch2.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.stroke();

  // Impact flare right on the mountain ridge
  const [ex, ey] = mainPts[mainPts.length - 1];
  ctx.globalAlpha = Math.min(1, flashLevel * 0.85);
  ctx.fillStyle = flashLevel > 0.6 ? '#14232A' : '#FFFCE8';
  ctx.fillRect(ex - 2, ey - 1, 5, 2);
  ctx.globalAlpha = 1;
}

export function drawPrecipOverlay({
  ctx,
  mood,
  weatherCode,
  precipitationMm,
  windKph,
  palette,
  timeSec,
  moonProgress = 0.35,
  sunProgress = 0.5,
  suppressFlash = false,
  densityMultiplier = 1,
}: DrawOverlayParams): void {
  const t = timeSec;
  const info = computePrecipIntensity(mood, weatherCode, precipitationMm, windKph);
  const windGust = Math.max(0.55, Math.min(2.6, 0.8 + windKph / 22));
  const isNightScene = mood === 'night' || mood === 'dusk';
  const isSunScene =
    mood === 'mist' || mood === 'morning' || mood === 'sunny' || mood === 'bright' || mood === 'sunset';
  const isRainActive = info.rainCount > 0;
  const sunShade = isSunScene ? getSunShade(sunProgress) : null;
  const flashLevel = getStormFlashLevel(t, mood, suppressFlash);

  // 1. Storm atmospheric darkening veil FIRST so animated rain & water stay vivid above it
  if (isRainActive && (mood === 'rain' || mood === 'storm')) {
    ctx.fillStyle = '#0D1C22';
    ctx.globalAlpha = mood === 'storm' ? 0.42 : 0.3;
    ctx.fillRect(0, 0, W, BANK_Y);
    ctx.globalAlpha = 1;
  }

  // 2. SLOW, SMOOTH FLOWING WATER SHIMMER & DEPTH BANDS (bright & visible ALL DAY & NIGHT!)
  drawWaterWaves(
    ctx,
    palette,
    t,
    isNightScene,
    isRainActive,
    windGust,
    sunShade ? sunShade.reflect : null
  );

  // 2b. CLEAN ORBITING PIXEL SUN (shade shifts naturally: rose dawn -> ivory noon -> gold bright spells -> fiery sunset)
  if (isSunScene && sunShade) {
    const sp = Math.max(0, Math.min(1, sunProgress));
    const angle = Math.PI - sp * Math.PI;
    // Left at dawn (x≈20), centered at noon (x≈63), right at bright/sunset (x≈106) without touching temp digits
    const sunX = 63 + Math.cos(angle) * 43;
    const sunY = 58 - Math.sin(angle) * 35;
    const sunR = mood === 'sunset' ? 9.5 : mood === 'bright' ? 9.0 : 8.5;
    const haloR = sunR + 6.5;

    // Gentle diagonal golden crepuscular sunbeams during Bright spells (and soft morning haze)
    if (mood === 'bright' || mood === 'sunset' || mood === 'morning') {
      const rayCount = mood === 'bright' ? 4 : 2;
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, W, BANK_Y);
      ctx.clip();
      for (let i = 0; i < rayCount; i++) {
        const sway = Math.sin(t * 0.55 + i * 1.7) * 5;
        const spread = -18 + i * (mood === 'bright' ? 14 : 20);
        const alpha = (mood === 'bright' ? 0.13 : 0.06) * (0.65 + 0.35 * Math.sin(t * 0.9 + i * 1.2));
        ctx.fillStyle = sunShade.halo;
        ctx.globalAlpha = alpha;
        ctx.beginPath();
        ctx.moveTo(sunX - 4, sunY);
        ctx.lineTo(sunX + 4, sunY);
        ctx.lineTo(sunX + spread + sway + 18, BANK_Y);
        ctx.lineTo(sunX + spread + sway - 18, BANK_Y);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    // Soft Bayer-dithered warm atmospheric halo tinted to sun shade
    ctx.fillStyle = sunShade.halo;
    for (let y = Math.floor(sunY - haloR); y <= Math.ceil(sunY + haloR); y++) {
      if (y < 2 || y >= LAKE_TOP_Y - 12) continue;
      for (let x = Math.floor(sunX - haloR); x <= Math.ceil(sunX + haloR); x++) {
        if (x < 2 || x >= W - 2) continue;
        const dist = Math.hypot(x - sunX, y - sunY);
        if (dist > sunR && dist <= haloR) {
          const fade = 1 - (dist - sunR) / 6.5;
          if (fade * 0.45 > bayer(x, y)) {
            ctx.globalAlpha = mood === 'mist' ? 0.32 : mood === 'bright' ? 0.44 : 0.38;
            ctx.fillRect(x, y, 1, 1);
          }
        }
      }
    }

    // Crisp clean sun disc tinted dynamically by sun position
    ctx.globalAlpha = 1;
    ctx.fillStyle = sunShade.disc;
    ctx.beginPath();
    ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2);
    ctx.fill();

    // Gentle shimmering sun reflection ribbon aligned beneath the sun on the moving lake
    for (let y = LAKE_TOP_Y + 1; y < BANK_Y - 1; y += 1.5) {
      const wy = y - LAKE_TOP_Y;
      const halfSpread = 2.8 + wy * 0.36;
      const waveOffset = Math.sin(t * 1.35 + wy * 0.58) * 2.4;
      const cx = sunX + waveOffset;
      const shimmer = 0.55 + 0.45 * Math.sin(t * 1.85 + wy * 0.92);
      ctx.fillStyle = sunShade.reflect;
      ctx.globalAlpha = ((mood === 'bright' ? 0.46 : 0.38) - (wy / 55) * 0.12) * shimmer;
      ctx.fillRect(snapHalf(cx - halfSpread * shimmer), snapHalf(y), Math.max(2, halfSpread * 2 * shimmer), 0.95);
    }

    // Drifting golden sunlit motes during Bright spells
    if (mood === 'bright') {
      ctx.fillStyle = '#FFF5C4';
      for (let i = 0; i < MOTES_POOL.length; i++) {
        const m = MOTES_POOL[i];
        const mx = (((m.x + t * m.speedX + Math.sin(t * 0.8 + m.phase) * 3) % W) + W) % W;
        const my = (((m.y + t * m.speedY) % (BANK_Y - 8)) + (BANK_Y - 8)) % (BANK_Y - 8) + 4;
        const twinkle = 0.35 + 0.65 * Math.sin(t * 2.2 + m.phase);
        ctx.globalAlpha = twinkle * 0.72;
        ctx.fillRect(mx, my, m.size, m.size);
      }
    }

    ctx.globalAlpha = 1;
  }

  // 3. TWINKLING STARS & SEMICIRCULAR ORBITING MOON (clear night & dusk)
  if (isNightScene) {
    ctx.fillStyle = palette.highlight;
    for (let i = 0; i < STAR_POOL.length; i++) {
      const s = STAR_POOL[i];
      const tw = 0.5 + 0.5 * Math.sin(t * 1.9 + s.phase);
      if (tw > 0.68) {
        ctx.globalAlpha = (tw - 0.68) * 2.5;
        ctx.fillRect(s.x, s.y, 1, 1);
      }
    }
    ctx.globalAlpha = 1;

    // Semicircular moon orbit path
    const p = Math.max(0, Math.min(1, moonProgress));
    const angle = Math.PI - p * Math.PI;
    const moonX = Math.round(70 + Math.cos(angle) * 44);
    const moonY = Math.round(62 - Math.sin(angle) * 36);
    const moonR = 8;

    const haloR = moonR + 6;
    for (let y = moonY - haloR; y <= moonY + haloR; y++) {
      if (y < 2 || y >= LAKE_TOP_Y - 14) continue;
      for (let x = moonX - haloR; x <= moonX + haloR; x++) {
        if (x < 2 || x >= W - 2) continue;
        const dist = Math.hypot(x - moonX, y - moonY);
        if (dist <= moonR) {
          const c1 = Math.hypot(x - (moonX - 2.6), y - (moonY - 1.8)) < 2.1;
          const c2 = Math.hypot(x - (moonX + 2.8), y - (moonY + 2.1)) < 1.9;
          const c3 = Math.hypot(x - (moonX - 0.8), y - (moonY + 3.6)) < 1.2;
          ctx.fillStyle = c1 || c2 || c3 ? '#7BA0C7' : palette.highlight;
          ctx.globalAlpha = mood === 'dusk' ? 0.92 : 1;
          ctx.fillRect(x, y, 1, 1);
        } else if (dist <= haloR) {
          const fade = 1 - (dist - moonR) / 6;
          if (fade * 0.42 > bayer(x, y)) {
            ctx.fillStyle = '#9FC0E2';
            ctx.globalAlpha = mood === 'dusk' ? 0.25 : 0.36;
            ctx.fillRect(x, y, 1, 1);
          }
        }
      }
    }
    ctx.globalAlpha = 1;

    // Gentle, slow rippling moonlight reflection drifting calmly across the lake
    for (let y = LAKE_TOP_Y + 1; y < BANK_Y - 1; y++) {
      const wy = y - LAKE_TOP_Y;
      const spread = 3.5 + wy * 0.45;
      const rowWave = Math.sin(t * 1.35 + wy * 0.55) * 2.2;
      const cx = moonX + rowWave;
      for (let x = Math.max(4, Math.floor(cx - spread)); x <= Math.min(W - 4, Math.ceil(cx + spread)); x++) {
        const dist = Math.abs(x - cx);
        const norm = dist / Math.max(1, spread);
        const shimmer = Math.sin(x * 0.5 + t * 1.9 + wy * 1.1) * 0.5 + 0.5;
        if ((1 - norm) * 0.9 * (0.4 + shimmer * 0.6) > bayer(x, y) * 0.84 && (y % 2 === 0 || norm < 0.45)) {
          ctx.fillStyle = norm < 0.44 ? palette.highlight : '#9AC0E5';
          ctx.globalAlpha = (1 - norm * 0.58) * 0.9;
          ctx.fillRect(snapHalf(x + Math.sin(t * 1.2 + y * 0.5) * 0.45), y, 1, 0.95);
        }
      }
    }
    ctx.globalAlpha = 1;
  }

  // 4. CRISP MOVING RAIN STREAKS + SURFACE SPRAY + FALLING WATER DROPS & GENTLY DRIFTING RIPPLES
  if (isRainActive) {
    const count = Math.max(22, Math.round(info.rainCount * densityMultiplier));
    const ripCount = Math.max(6, Math.round(info.rippleCount * densityMultiplier));

    for (let i = 0; i < SPRAY_POOL.length; i++) {
      const sp = SPRAY_POOL[i];
      const span = W + sp.width + 16;
      const sx = (((sp.baseX - t * sp.speed * info.rainSpeedScale) % span) + span) % span - sp.width;
      const edge = Math.min(1, Math.max(0, (sx + sp.width) / 14), Math.max(0, (W - sx) / 14));
      ctx.fillStyle = '#E8F3F2';
      ctx.globalAlpha = (0.07 + 0.04 * Math.sin(t * 2.2 + sp.phase)) * edge;
      ctx.fillRect(sx, sp.y, sp.width, 1.4);
    }

    ctx.lineCap = 'round';
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, W, BANK_Y);
    ctx.clip();

    for (let i = 0; i < count; i++) {
      const r = RAIN_POOL[i];
      const vy = r.speed * info.rainSpeedScale;
      const vx = vy * info.windSlope;

      const travelY = ((r.y + t * vy) % (BANK_Y + r.len + 10)) - r.len;
      const wrapW = W + 72;
      const travelX = (((r.x - t * vx) % wrapW) + wrapW) % wrapW - 36;

      const dx = r.len * info.windSlope;
      const headX = travelX - dx;
      const headY = travelY + r.len;

      ctx.strokeStyle = r.layer === 2 ? '#FFFFFF' : palette.highlight;
      ctx.lineWidth = r.thickness;
      ctx.globalAlpha = r.alpha * 0.68;
      ctx.beginPath();
      ctx.moveTo(travelX, travelY);
      ctx.lineTo(headX, headY);
      ctx.stroke();

      ctx.globalAlpha = r.alpha;
      ctx.beginPath();
      ctx.moveTo(headX + dx * 0.3, headY - r.len * 0.3);
      ctx.lineTo(headX, headY);
      ctx.stroke();
    }
    ctx.restore();

    for (let i = 0; i < ripCount; i++) {
      const rp = RIPPLE_POOL[i];
      const p = ((t / rp.period) * (0.95 + info.rainSpeedScale * 0.22) + rp.phase) % 1;
      const rx = (((rp.x + t * rp.driftSpeed) % (W - 10)) + (W - 10)) % (W - 10) + 5;
      const ry = rp.y;

      ctx.fillStyle = '#FFFFFF';

      if (p < 0.22) {
        const dp = p / 0.22;
        const dropY = ry - 18 * (1 - dp);
        const dropX = rx + 6 * (1 - dp);
        ctx.globalAlpha = 0.6 + dp * 0.4;
        ctx.fillRect(dropX, dropY, 1.1, 2.4);
        continue;
      }

      const sp = (p - 0.22) / 0.78;
      if (sp > 0.94) continue;
      const radX = Math.max(1, sp * rp.maxR);
      const radY = Math.max(0.5, sp * 2.4);
      const fade = 1 - sp / 0.94;

      if (sp < 0.28) {
        const crown = sp / 0.28;
        const lift = Math.sin(crown * Math.PI) * 3.8;
        const spreadOut = crown * 2.8;
        ctx.globalAlpha = fade;
        ctx.fillRect(rx - 0.5, ry - 0.5, 1.6, 1.1);
        ctx.fillRect(rx - 1.2 - spreadOut, ry - 0.8 - lift, 1, 1);
        ctx.fillRect(rx + 1.2 + spreadOut, ry - 0.8 - lift, 1, 1);
        ctx.fillRect(rx, ry - 1.4 - lift * 1.15, 0.9, 1);
      }

      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 0.9;
      ctx.globalAlpha = fade * 0.88;
      ctx.beginPath();
      ctx.ellipse(rx, ry, radX, radY, 0, 0, Math.PI * 2);
      ctx.stroke();

      if (sp > 0.25 && radX > 2.2) {
        ctx.globalAlpha = fade * 0.48;
        ctx.beginPath();
        ctx.ellipse(rx, ry, radX * 0.52, radY * 0.52, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // Iconic forked pixel lightning bolt crackling across the mountain/sky during thunderstorm strikes
    if (mood === 'storm' && flashLevel > 0.05) {
      drawLightningBolt(ctx, t, flashLevel);
    }
    ctx.globalAlpha = 1;
  }

  // 4. MOVING SNOWFLAKES (scales with precipitationMm!)
  if (info.snowCount > 0) {
    const count = Math.max(12, Math.round(info.snowCount * densityMultiplier));

    if (info.snowHazeAlpha > 0) {
      ctx.fillStyle = '#EDF4FA';
      ctx.globalAlpha = info.snowHazeAlpha;
      ctx.fillRect(0, 0, W, BANK_Y);
    }

    ctx.fillStyle = '#FFFFFF';
    for (let i = 0; i < count; i++) {
      const s = SNOW_POOL[i];
      const py = (s.y + t * s.speed * info.snowSpeedScale) % BANK_Y;
      const sway = Math.sin(t * s.driftFreq + s.phase) * s.driftAmp;
      const windPush = t * (windGust * 6.5 * (s.size === 2 ? 1.35 : 0.8));
      const px = (((s.x + sway + windPush) % W) + W) % W;

      ctx.globalAlpha = s.alpha;
      const ix = Math.round(px);
      const iy = Math.round(py);
      if (s.fluffy) {
        ctx.fillRect(ix, iy, 1, 1);
        ctx.fillRect(ix - 1, iy, 1, 1);
        ctx.fillRect(ix + 1, iy, 1, 1);
        ctx.fillRect(ix, iy - 1, 1, 1);
        ctx.fillRect(ix, iy + 1, 1, 1);
      } else {
        ctx.fillRect(ix, iy, s.size, s.size);
      }
    }

    const dustAlpha = Math.min(0.7, 0.25 + (info.snowCount / MAX_SNOW) * 0.45);
    ctx.globalAlpha = dustAlpha;
    for (let x = 0; x < W; x += 2) {
      const lift = Math.sin(x * 0.14) > 0.25 ? 1 : 0;
      ctx.fillRect(x, BANK_Y - lift, 2, 1);
    }

    ctx.globalAlpha = 1;
  }
}
