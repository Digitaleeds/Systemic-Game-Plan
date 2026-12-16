import type {
  ContrastAuditEntrySummary,
  ContrastAuditReport,
} from './diagnosticsStore.ts';
import { inspectUiPaletteContrast } from './mapLogic.ts';

export interface RgbaColor {
  r: number;
  g: number;
  b: number;
  a: number;
}

function parseAlphaToken(raw: string | undefined): number {
  if (raw === undefined) return 1;
  const s = raw.trim();
  if (s.endsWith('%')) {
    return Math.max(0, Math.min(1, Number(s.slice(0, -1)) / 100));
  }
  return Math.max(0, Math.min(1, Number(s)));
}

function linearToSrgb255(c: number): number {
  const clamped = Math.max(0, Math.min(1, c));
  const v =
    clamped <= 0.0031308
      ? 12.92 * clamped
      : 1.055 * Math.pow(clamped, 1 / 2.4) - 0.055;
  return Math.round(v * 255);
}

function oklabToRgba(L: number, a: number, b: number, alpha: number): RgbaColor {
  const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = L - 0.0894841775 * a - 1.291485548 * b;
  const l = l_ * l_ * l_;
  const m = m_ * m_ * m_;
  const s = s_ * s_ * s_;
  return {
    r: linearToSrgb255(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    g: linearToSrgb255(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    b: linearToSrgb255(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s),
    a: alpha,
  };
}

export function parseCssColor(raw: string): RgbaColor | null {
  const s = raw.trim();
  if (!s || s === 'transparent') return { r: 0, g: 0, b: 0, a: 0 };

  if (s.startsWith('#')) {
    const hex = s.slice(1);
    if (hex.length === 3 || hex.length === 4) {
      const r = parseInt(hex[0] + hex[0], 16);
      const g = parseInt(hex[1] + hex[1], 16);
      const b = parseInt(hex[2] + hex[2], 16);
      const a = hex.length === 4 ? parseInt(hex[3] + hex[3], 16) / 255 : 1;
      return { r, g, b, a };
    }
    if (hex.length === 6 || hex.length === 8) {
      const r = parseInt(hex.slice(0, 2), 16);
      const g = parseInt(hex.slice(2, 4), 16);
      const b = parseInt(hex.slice(4, 6), 16);
      const a = hex.length === 8 ? parseInt(hex.slice(6, 8), 16) / 255 : 1;
      return { r, g, b, a };
    }
    return null;
  }

  const rgbMatch = s.match(
    /^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/i
  );
  if (rgbMatch) {
    return {
      r: Math.max(0, Math.min(255, Number(rgbMatch[1]))),
      g: Math.max(0, Math.min(255, Number(rgbMatch[2]))),
      b: Math.max(0, Math.min(255, Number(rgbMatch[3]))),
      a: parseAlphaToken(rgbMatch[4]),
    };
  }

  const oklabMatch = s.match(
    /^oklab\(\s*([+-]?[\d.]+%?)\s+([+-]?[\d.]+%?)\s+([+-]?[\d.]+%?)(?:\s*\/\s*([\d.]+%?))?\s*\)$/i
  );
  if (oklabMatch) {
    const parseLab = (tok: string, pctScale: number) =>
      tok.endsWith('%')
        ? (Number(tok.slice(0, -1)) / 100) * pctScale
        : Number(tok);
    return oklabToRgba(
      parseLab(oklabMatch[1], 1),
      parseLab(oklabMatch[2], 0.4),
      parseLab(oklabMatch[3], 0.4),
      parseAlphaToken(oklabMatch[4])
    );
  }

  const oklchMatch = s.match(
    /^oklch\(\s*([+-]?[\d.]+%?)\s+([+-]?[\d.]+%?)\s+([+-]?[\d.]+(?:deg|rad|turn)?)(?:\s*\/\s*([\d.]+%?))?\s*\)$/i
  );
  if (oklchMatch) {
    const L = oklchMatch[1].endsWith('%')
      ? Number(oklchMatch[1].slice(0, -1)) / 100
      : Number(oklchMatch[1]);
    const C = oklchMatch[2].endsWith('%')
      ? (Number(oklchMatch[2].slice(0, -1)) / 100) * 0.4
      : Number(oklchMatch[2]);
    const hRaw = oklchMatch[3].toLowerCase();
    const hRad = hRaw.endsWith('rad')
      ? parseFloat(hRaw)
      : hRaw.endsWith('turn')
        ? parseFloat(hRaw) * Math.PI * 2
        : (parseFloat(hRaw) * Math.PI) / 180;
    return oklabToRgba(
      L,
      C * Math.cos(hRad),
      C * Math.sin(hRad),
      parseAlphaToken(oklchMatch[4])
    );
  }

  const srgbMatch = s.match(
    /^color\(\s*srgb\s+([+-]?[\d.]+)\s+([+-]?[\d.]+)\s+([+-]?[\d.]+)(?:\s*\/\s*([\d.]+%?))?\s*\)$/i
  );
  if (srgbMatch) {
    return {
      r: Math.round(Math.max(0, Math.min(1, Number(srgbMatch[1]))) * 255),
      g: Math.round(Math.max(0, Math.min(1, Number(srgbMatch[2]))) * 255),
      b: Math.round(Math.max(0, Math.min(1, Number(srgbMatch[3]))) * 255),
      a: parseAlphaToken(srgbMatch[4]),
    };
  }

  return null;
}

export function alphaComposite(fg: RgbaColor, bg: RgbaColor): RgbaColor {
  const a = fg.a;
  return {
    r: Math.round(fg.r * a + bg.r * (1 - a)),
    g: Math.round(fg.g * a + bg.g * (1 - a)),
    b: Math.round(fg.b * a + bg.b * (1 - a)),
    a: 1,
  };
}

export function rgbToHex(c: { r: number; g: number; b: number }): string {
  const toHex = (n: number) =>
    Math.max(0, Math.min(255, Math.round(n)))
      .toString(16)
      .padStart(2, '0')
      .toUpperCase();
  return `#${toHex(c.r)}${toHex(c.g)}${toHex(c.b)}`;
}

export function relativeLuminanceRgb(c: { r: number; g: number; b: number }): number {
  const lin = (v: number) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * lin(c.r) + 0.7152 * lin(c.g) + 0.0722 * lin(c.b);
}

export function contrastRatioRgba(
  foreground: RgbaColor,
  background: RgbaColor
): number {
  const fgOpaque = foreground.a < 1 ? alphaComposite(foreground, background) : foreground;
  const l1 = relativeLuminanceRgb(fgOpaque);
  const l2 = relativeLuminanceRgb(background);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return Number(((lighter + 0.05) / (darker + 0.05)).toFixed(2));
}

function extractGradientColor(bgImage: string): RgbaColor | null {
  if (!bgImage || bgImage === 'none') return null;
  const tokenMatch = bgImage.match(
    /(oklab\([^)]+\)|oklch\([^)]+\)|color\(srgb[^)]+\)|rgba?\([^)]+\)|#[0-9a-f]{3,8})/i
  );
  return tokenMatch ? parseCssColor(tokenMatch[1]) : null;
}

function resolveOpaqueBackdrop(el: Element | null, fallbackBg: RgbaColor): RgbaColor {
  const layers: RgbaColor[] = [];
  let cur: Element | null = el;
  while (cur && cur !== document.documentElement) {
    const cs = window.getComputedStyle(cur);
    const parsedBg = parseCssColor(cs.backgroundColor);
    const layer =
      parsedBg && parsedBg.a > 0.01
        ? parsedBg
        : extractGradientColor(cs.backgroundImage);
    if (layer && layer.a > 0.01) {
      layers.unshift(layer);
      if (layer.a >= 0.99) break;
    }
    cur = cur.parentElement;
  }

  let acc = fallbackBg;
  for (const layer of layers) {
    acc = layer.a < 1 ? alphaComposite(layer, acc) : layer;
  }
  return acc;
}

/**
 * Runs both static palette token checks and a live DOM computed-style inspection
 * across interactive controls, headings, inputs, and status labels.
 */
export function runComprehensiveContrastAudit(
  theme: 'light' | 'dark',
  maxDomElements = 80
): ContrastAuditReport {
  const tokenResults = inspectUiPaletteContrast();
  const tokenChecks: ContrastAuditEntrySummary[] = tokenResults.map((t) => ({
    label: t.pairName,
    foreground: t.foreground,
    background: t.background,
    ratio: t.ratio,
    requiredRatio: 4.5,
    passes: t.passesAA,
  }));

  const domChecks: ContrastAuditEntrySummary[] = [];

  if (typeof window !== 'undefined' && typeof document !== 'undefined') {
    const rootBg: RgbaColor =
      theme === 'dark'
        ? { r: 22, g: 9, b: 33, a: 1 }
        : { r: 250, g: 240, b: 248, a: 1 };

    const candidates = document.querySelectorAll(
      'header button, header a, aside button, aside label, aside p, aside span, aside h2, aside h3, main button, dialog button, dialog p, dialog label'
    );

    const seenLabels = new Set<string>();
    for (let i = 0; i < candidates.length && domChecks.length < maxDomElements; i++) {
      const el = candidates[i];
      if (!(el instanceof HTMLElement)) continue;
      const rect = el.getBoundingClientRect();
      if (rect.width < 4 || rect.height < 4) continue;

      const cs = window.getComputedStyle(el);
      if (
        cs.display === 'none' ||
        cs.visibility === 'hidden' ||
        Number(cs.opacity) < 0.25
      ) {
        continue;
      }

      // SVG map marker medallions render their visible text & core fill inside <svg>
      if (el.hasAttribute('data-marker-shape')) {
        const svgText = el.querySelector('svg text');
        if (svgText) {
          const textFill = parseCssColor(svgText.getAttribute('fill') || '');
          const filledPaths = Array.from(el.querySelectorAll('svg path'))
            .map((p) => parseCssColor(p.getAttribute('fill') || ''))
            .filter((c): c is RgbaColor => Boolean(c && c.a >= 0.95));
          const coreBg = filledPaths[filledPaths.length - 1];
          const textLabel = (svgText.textContent || '').trim();
          if (textFill && coreBg && textLabel) {
            const ratio = contrastRatioRgba(textFill, coreBg);
            const fgHex = rgbToHex(textFill);
            const bgHex = rgbToHex(coreBg);
            const dedupKey = `${fgHex}|${bgHex}|marker-${textLabel}`;
            if (!seenLabels.has(dedupKey)) {
              seenLabels.add(dedupKey);
              domChecks.push({
                label: `Map Cluster (${textLabel})`,
                foreground: fgHex,
                background: bgHex,
                ratio,
                requiredRatio: 4.5,
                passes: ratio >= 4.5,
                selectorHint: el.getAttribute('data-testid') || 'poi-cluster',
              });
            }
          }
        }
        continue;
      }

      const rawText = (el.innerText || el.getAttribute('aria-label') || '')
        .replace(/\s+/g, ' ')
        .trim();
      if (!rawText) continue;

      const fg = parseCssColor(cs.color);
      if (!fg || fg.a < 0.05) continue;

      const bg = resolveOpaqueBackdrop(el, rootBg);
      const fontSize = parseFloat(cs.fontSize || '14');
      const fontWeight = parseInt(cs.fontWeight || '400', 10);
      const isLargeText = fontSize >= 24 || (fontSize >= 18.66 && fontWeight >= 700);
      const requiredRatio = isLargeText ? 3.0 : 4.5;
      const ratio = contrastRatioRgba(fg, bg);
      const fgHex = rgbToHex(fg.a < 1 ? alphaComposite(fg, bg) : fg);
      const bgHex = rgbToHex(bg);
      const dedupKey = `${fgHex}|${bgHex}|${rawText.slice(0, 24)}`;
      if (seenLabels.has(dedupKey)) continue;
      seenLabels.add(dedupKey);

      domChecks.push({
        label: rawText.slice(0, 42),
        foreground: fgHex,
        background: bgHex,
        ratio,
        requiredRatio,
        passes: ratio >= requiredRatio,
        selectorHint: el.getAttribute('data-testid') || el.tagName.toLowerCase(),
      });
    }
  }

  const all = [...tokenChecks, ...domChecks];
  const failedCount = all.filter((c) => !c.passes).length;

  return {
    checkedAt: new Date().toISOString(),
    theme,
    totalChecked: all.length,
    passedCount: all.length - failedCount,
    failedCount,
    tokenChecks,
    domChecks,
  };
}
