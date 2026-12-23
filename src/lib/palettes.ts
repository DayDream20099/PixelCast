import type {SceneMood} from '../types/weather';

export interface ScenePalette {
  skyTop: string;
  skyMid: string;
  skyHorizon: string;
  highlight: string;
  mountainLight: string;
  mountainShadow: string;
  cabinWall: string;
  cabinRoof: string;
  windowGlow: string;
  waterDeep: string;
  waterMid: string;
  ink: string;
  barFill: string;
  barDim: string;
  textPrimary: string;
  textSecondary: string;
  backdrop: string;
  backdropInk: string;
  backdropMuted: string;
  backdropSurface: string;
  backdropBorder: string;
  isDarkBackdrop: boolean;
}

const P = (
  skyTop: string,
  skyMid: string,
  skyHorizon: string,
  highlight: string,
  mountainLight: string,
  mountainShadow: string,
  cabinWall: string,
  cabinRoof: string,
  windowGlow: string,
  waterDeep: string,
  waterMid: string,
  ink: string,
  barFill: string,
  barDim: string,
  textPrimary: string,
  textSecondary: string,
  backdrop: string,
  backdropInk: string,
  backdropMuted: string,
  backdropSurface: string,
  backdropBorder: string,
  isDarkBackdrop: boolean
): ScenePalette => ({
  skyTop,
  skyMid,
  skyHorizon,
  highlight,
  mountainLight,
  mountainShadow,
  cabinWall,
  cabinRoof,
  windowGlow,
  waterDeep,
  waterMid,
  ink,
  barFill,
  barDim,
  textPrimary,
  textSecondary,
  backdrop,
  backdropInk,
  backdropMuted,
  backdropSurface,
  backdropBorder,
  isDarkBackdrop,
});

export const SCENE_IMAGES: Record<SceneMood, string> = {
  mist: '/scenes/mist.png',
  morning: '/scenes/morning.png',
  sunny: '/scenes/sunny.png',
  bright: '/scenes/bright.png',
  cloudy: '/scenes/cloudy.png',
  rain: '/scenes/rain.png',
  storm: '/scenes/rain.png',
  snow: '/scenes/cloudy.png',
  sunset: '/scenes/sunset.png',
  dusk: '/scenes/night.png',
  night: '/scenes/night.png',
};

export const SCENE_PALETTES: Record<SceneMood, ScenePalette> = {
  mist: P('#BA485B', '#DD847A', '#F3BFA8', '#FDEAC5', '#EEB09A', '#AE5F62', '#F4CEB6', '#4D3242', '#FFF0C8', '#3F354D', '#B96F70', '#283049', '#D66972', '#6B4958', '#FFF2E0', '#F8D4C2', '#F2C9AB', '#283049', '#6D5450', '#FAF0E6', '#E1C5AE', false),
  morning: P('#219692', '#52BCB5', '#9EE0D7', '#FDF3D1', '#C8EDE7', '#2B7D7D', '#EFF7F5', '#1C5358', '#FFF3BF', '#174B51', '#389998', '#174348', '#4EB4AE', '#285F63', '#FFF9EB', '#D3EFEA', '#EFF2C8', '#174348', '#3C6A6E', '#F4F7DE', '#CBD4B0', false),
  sunny: P('#1D78B4', '#469ED4', '#98D1EC', '#FEF8DC', '#D8ECF5', '#2E6A99', '#EFF5F7', '#1F496B', '#FFF3BF', '#15446C', '#378AC2', '#133E4B', '#4DA3D4', '#2B5B82', '#FFF9EB', '#D8EEFA', '#D6E8F2', '#133E4B', '#3E6280', '#EAF4FB', '#B7D5E8', false),
  bright: P('#237672', '#4F9880', '#E8B25C', '#FBEBB7', '#6BA08B', '#286362', '#F7E7B8', '#1C4B50', '#FFE694', '#163D45', '#2F7D7A', '#143038', '#E5AA50', '#27595D', '#FFF6D8', '#E6DEC2', '#EED394', '#143038', '#4F5E58', '#F6E7BE', '#D4BC82', false),
  cloudy: P('#2E454B', '#557279', '#9DB3B6', '#E9E9C9', '#A8BCBD', '#354F56', '#CFDAD9', '#1D2F35', '#FFE6A8', '#1E333B', '#466168', '#14232A', '#6E8F94', '#394E54', '#F3F1DE', '#C2CFD0', '#9FB0AC', '#14232A', '#3B4F54', '#C4D2CF', '#8A9D99', false),
  rain: P('#385A5E', '#577373', '#8CA59D', '#E9E9C9', '#738C87', '#2B4044', '#A6B5AA', '#1A2D31', '#FFE39D', '#1E3135', '#496362', '#14232C', '#7D9793', '#394E50', '#EEEBD3', '#C5D1C8', '#8FA296', '#14232C', '#2D4346', '#A7B6AC', '#76897D', false),
  storm: P('#23343A', '#3E5359', '#71878B', '#ECE9D0', '#597076', '#1E2D33', '#8C9EA1', '#111C21', '#FFD67A', '#152227', '#354A50', '#0F1B22', '#6D858B', '#2F4046', '#F0EED9', '#BAC7CA', '#28383E', '#ECE9D8', '#A7B6B9', '#34464D', '#465B63', true),
  snow: P('#5E85A3', '#8FAEC2', '#C8DCE8', '#F9FBFE', '#EDF4F9', '#557996', '#DAE6EF', '#F2F7FA', '#FFE19E', '#2A4961', '#6E95B0', '#182A39', '#98B9CE', '#416178', '#FFFFFF', '#DCE8F0', '#DCE6EE', '#182A39', '#4A6880', '#EEF4F8', '#C1D2DF', false),
  sunset: P('#9F2C2D', '#DC712A', '#F4AE4E', '#FBE49A', '#E89242', '#6E2F1E', '#B85A2D', '#3E1A12', '#FFE9A2', '#3A1913', '#B95424', '#291820', '#EC8D41', '#6B3421', '#FFF0C2', '#F8CAA0', '#F0C59B', '#291820', '#6D4334', '#F8DAC0', '#DFAE82', false),
  dusk: P('#2B3654', '#584B68', '#C96D68', '#F6E9B6', '#8E6674', '#25324E', '#46516E', '#171E30', '#FFE79E', '#182038', '#5E4460', '#101829', '#DC8573', '#3D3B56', '#FFF0CB', '#DBC2BA', '#252F4A', '#F2EAD9', '#A8B1C6', '#313D5C', '#445275', true),
  night: P('#0D1728', '#1A3459', '#39628F', '#F6E9B6', '#335883', '#12253F', '#254266', '#0B1728', '#FFE599', '#0B172A', '#1E3C63', '#0B1727', '#5E92C7', '#243C5A', '#FFF2C8', '#A8C3DF', '#0D192B', '#EEF3F9', '#8DA6C2', '#15253D', '#243957', true),
};

export type RGB = [number, number, number];

export function hexToRgb(hex: string): RGB {
  const n = parseInt(hex.replace('#', ''), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function rgbToHex([r, g, b]: RGB): string {
  const c = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  return `#${((1 << 24) + (c(r) << 16) + (c(g) << 8) + c(b)).toString(16).slice(1)}`;
}

export function lerpPalette(a: ScenePalette, b: ScenePalette, t: number): ScenePalette {
  const mix = (x: string, y: string) => {
    const ar = hexToRgb(x);
    const br = hexToRgb(y);
    return rgbToHex([
      ar[0] + (br[0] - ar[0]) * t,
      ar[1] + (br[1] - ar[1]) * t,
      ar[2] + (br[2] - ar[2]) * t,
    ]);
  };
  return P(
    mix(a.skyTop, b.skyTop),
    mix(a.skyMid, b.skyMid),
    mix(a.skyHorizon, b.skyHorizon),
    mix(a.highlight, b.highlight),
    mix(a.mountainLight, b.mountainLight),
    mix(a.mountainShadow, b.mountainShadow),
    mix(a.cabinWall, b.cabinWall),
    mix(a.cabinRoof, b.cabinRoof),
    mix(a.windowGlow, b.windowGlow),
    mix(a.waterDeep, b.waterDeep),
    mix(a.waterMid, b.waterMid),
    mix(a.ink, b.ink),
    mix(a.barFill, b.barFill),
    mix(a.barDim, b.barDim),
    mix(a.textPrimary, b.textPrimary),
    mix(a.textSecondary, b.textSecondary),
    mix(a.backdrop, b.backdrop),
    mix(a.backdropInk, b.backdropInk),
    mix(a.backdropMuted, b.backdropMuted),
    mix(a.backdropSurface, b.backdropSurface),
    mix(a.backdropBorder, b.backdropBorder),
    t < 0.5 ? a.isDarkBackdrop : b.isDarkBackdrop
  );
}
