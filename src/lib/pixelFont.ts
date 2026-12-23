// Chunky bold bitmap font (7x11 logical pixels, drawn scaled onto the 160x160 scene)
export const GLYPHS: Record<string, string[]> = {
  '0': [
    '..###..',
    '.#####.',
    '##...##',
    '##...##',
    '##...##',
    '##...##',
    '##...##',
    '##...##',
    '##...##',
    '.#####.',
    '..###..',
  ],
  '1': [
    '...##..',
    '..###..',
    '.####..',
    '##.##..',
    '...##..',
    '...##..',
    '...##..',
    '...##..',
    '...##..',
    '.######',
    '.######',
  ],
  '2': [
    '.#####.',
    '#######',
    '##...##',
    '.....##',
    '....##.',
    '..###..',
    '.##....',
    '##.....',
    '##.....',
    '#######',
    '#######',
  ],
  '3': [
    '.#####.',
    '#######',
    '##...##',
    '.....##',
    '..####.',
    '..####.',
    '.....##',
    '.....##',
    '##...##',
    '#######',
    '.#####.',
  ],
  '4': [
    '....##.',
    '...###.',
    '..####.',
    '.##.##.',
    '##..##.',
    '##..##.',
    '#######',
    '#######',
    '....##.',
    '....##.',
    '....##.',
  ],
  '5': [
    '#######',
    '#######',
    '##.....',
    '##.....',
    '######.',
    '##...##',
    '.....##',
    '.....##',
    '##...##',
    '#######',
    '.#####.',
  ],
  '6': [
    '..####.',
    '.#####.',
    '##.....',
    '##.....',
    '######.',
    '#######',
    '##...##',
    '##...##',
    '##...##',
    '#######',
    '.#####.',
  ],
  '7': [
    '#######',
    '#######',
    '.....##',
    '....##.',
    '...##..',
    '...##..',
    '..##...',
    '..##...',
    '..##...',
    '..##...',
    '..##...',
  ],
  '8': [
    '.#####.',
    '#######',
    '##...##',
    '##...##',
    '.#####.',
    '.#####.',
    '##...##',
    '##...##',
    '##...##',
    '#######',
    '.#####.',
  ],
  '9': [
    '.#####.',
    '#######',
    '##...##',
    '##...##',
    '#######',
    '.######',
    '.....##',
    '.....##',
    '....##.',
    '.####..',
    '.###...',
  ],
  '-': [
    '.......',
    '.......',
    '.......',
    '.......',
    '######.',
    '######.',
    '.......',
    '.......',
    '.......',
    '.......',
    '.......',
  ],
  '°': [
    '.###.',
    '##.##',
    '##.##',
    '##.##',
    '.###.',
  ],
};

export interface PixelPoint {
  x: number;
  y: number;
}

export function buildTempPixels(tempStr: string, rightX: number, topY: number, scale = 2): PixelPoint[] {
  const chars = `${tempStr}°`.split('');
  const charWidths = chars.map((ch) => (ch === '°' ? 5 : 7) * scale);
  const gap = scale;
  const totalWidth = charWidths.reduce((s, w) => s + w, 0) + gap * (chars.length - 1);

  const pts: PixelPoint[] = [];
  let cursorX = rightX - totalWidth;

  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    const glyph = GLYPHS[ch] ?? GLYPHS['0'];
    const rows = glyph.length;
    const cols = glyph[0].length;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (glyph[r][c] === '#') {
          pts.push({x: cursorX + c * scale, y: topY + r * scale});
        }
      }
    }
    cursorX += charWidths[i] + gap;
  }
  return pts;
}

// Crisp kinetic draw with vertical split-flap / dissolve morph matching the video
export function drawMorphingTemp(
  ctx: CanvasRenderingContext2D,
  fromStr: string,
  toStr: string,
  progress: number, // 0..1
  rightX: number,
  topY: number,
  scale: number,
  fill: string,
  shadow: string
) {
  const eased = progress >= 1 ? 1 : 1 - Math.pow(1 - Math.max(0, progress), 3);

  const drawSet = (pts: PixelPoint[], alpha: number, slideY: number, wave: number) => {
    if (alpha <= 0.02) return;
    ctx.save();
    // Draw shadow first
    ctx.fillStyle = shadow;
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      const stagger = ((p.x * 7 + p.y * 13) % 11) / 11;
      const localShift = slideY * (0.4 + stagger * 0.9) + Math.sin(p.x * 0.25 + wave) * (wave > 0 ? 1.5 : 0);
      const px = Math.round(p.x);
      const py = Math.round(p.y + localShift);
      if (alpha > 0.25) {
        ctx.fillRect(px + 1, py + 1, scale, scale);
      }
    }
    // Draw foreground pixels
    ctx.fillStyle = fill;
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      const stagger = ((p.x * 7 + p.y * 13) % 11) / 11;
      const localShift = slideY * (0.4 + stagger * 0.9) + Math.sin(p.x * 0.25 + wave) * (wave > 0 ? 1.5 : 0);
      ctx.fillRect(Math.round(p.x), Math.round(p.y + localShift), scale, scale);
    }
    ctx.restore();
  };

  const toPts = buildTempPixels(toStr, rightX, topY, scale);

  if (eased >= 0.99 || fromStr === toStr) {
    drawSet(toPts, 1, 0, 0);
    return;
  }

  const fromPts = buildTempPixels(fromStr, rightX, topY, scale);
  // Old pixels tumble downward and dissolve
  drawSet(fromPts, 1 - eased * 1.15, eased * 14, eased * 4);
  // New pixels cascade smoothly into place from above
  drawSet(toPts, eased * 1.15, -(1 - eased) * 12, (1 - eased) * 3);
}
