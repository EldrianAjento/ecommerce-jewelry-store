import {
  DEFAULT_SCENE_LIGHTING,
  type RgbColor,
  type SceneLightingEstimate,
} from "@/lib/vto/types";

export interface SampledFrameBuffer {
  data: Uint8ClampedArray;
  width: number;
  height: number;
}

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

function luminance(r: number, g: number, b: number): number {
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
}

function readPixel(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  px: number,
  py: number
): RgbColor {
  const x = clamp(Math.round(px), 0, width - 1);
  const y = clamp(Math.round(py), 0, height - 1);
  const idx = (y * width + x) * 4;
  return {
    r: data[idx] ?? 180,
    g: data[idx + 1] ?? 150,
    b: data[idx + 2] ?? 130,
  };
}

/**
 * Pure pixel-buffer scene lighting analyzer (DOM-free and unit-testable).
 * Extracts:
 * - Local skin RGB directly under the jewelry anchor (for warm multiply contact shadows & skin-bounce reflections)
 * - Directional key-light vector (keyLightX, keyLightY) from local cylindrical skin shading + global scene illumination
 * - Ambient luminance & adaptive exposure multiplier so jewelry dims naturally in warm rooms and brightens in daylight
 * - Scene color temperature (warmth) for natural gold/silver color harmonization
 */
export function analyzeSceneLightingFromPixels(params: {
  data: Uint8ClampedArray;
  width: number;
  height: number;
  focusXNorm: number;
  focusYNorm: number;
  spanNorm?: number;
}): SceneLightingEstimate {
  const { data, width, height, focusXNorm, focusYNorm, spanNorm = 0.16 } = params;
  if (width < 4 || height < 4 || data.length < width * height * 4) {
    return DEFAULT_SCENE_LIGHTING;
  }

  const cx = clamp(focusXNorm, 0.05, 0.95) * width;
  const cy = clamp(focusYNorm, 0.05, 0.95) * height;
  const radiusX = Math.max(3, Math.min(width * 0.22, width * spanNorm * 0.55));
  const radiusY = Math.max(3, Math.min(height * 0.22, height * spanNorm * 0.55));

  // 1. Sample central skin patch (3x3 weighted grid around focus point)
  let skinR = 0;
  let skinG = 0;
  let skinB = 0;
  let skinWeight = 0;

  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const w = dx === 0 && dy === 0 ? 2.5 : 1.0;
      const c = readPixel(
        data,
        width,
        height,
        cx + dx * radiusX * 0.22,
        cy + dy * radiusY * 0.22
      );
      skinR += c.r * w;
      skinG += c.g * w;
      skinB += c.b * w;
      skinWeight += w;
    }
  }

  const rawSkin: RgbColor = {
    r: clamp(Math.round(skinR / skinWeight), 70, 240),
    g: clamp(Math.round(skinG / skinWeight), 52, 224),
    b: clamp(Math.round(skinB / skinWeight), 40, 206),
  };

  // 2. Measure local directional luminance gradient across the skin surface
  let sumLeft = 0;
  let sumRight = 0;
  let sumTop = 0;
  let sumBottom = 0;
  let localLumSum = 0;
  let localLumSqSum = 0;
  let localCount = 0;
  let warmSum = 0;

  const gridN = 5;
  for (let iy = 0; iy < gridN; iy++) {
    const fy = (iy / (gridN - 1)) * 2 - 1; // -1 .. +1
    for (let ix = 0; ix < gridN; ix++) {
      const fx = (ix / (gridN - 1)) * 2 - 1;
      const c = readPixel(data, width, height, cx + fx * radiusX, cy + fy * radiusY);
      const lum = luminance(c.r, c.g, c.b);
      localLumSum += lum;
      localLumSqSum += lum * lum;
      localCount += 1;
      warmSum += (c.r - c.b) / 255;

      if (fx < -0.2) sumLeft += lum;
      if (fx > 0.2) sumRight += lum;
      if (fy < -0.2) sumTop += lum;
      if (fy > 0.2) sumBottom += lum;
    }
  }

  // 3. Measure coarse global frame luminance & unbiased top/bottom/left/right balance
  let gTop = 0;
  let gTopCount = 0;
  let gBottom = 0;
  let gBottomCount = 0;
  let gLeft = 0;
  let gLeftCount = 0;
  let gRight = 0;
  let gRightCount = 0;
  let gLum = 0;
  let gCount = 0;
  const stepX = Math.max(1, Math.floor(width / 12));
  const stepY = Math.max(1, Math.floor(height / 12));

  for (let y = 0; y < height; y += stepY) {
    for (let x = 0; x < width; x += stepX) {
      const c = readPixel(data, width, height, x, y);
      const lum = luminance(c.r, c.g, c.b);
      gLum += lum;
      gCount += 1;
      if (y < height * 0.5) {
        gTop += lum;
        gTopCount += 1;
      } else {
        gBottom += lum;
        gBottomCount += 1;
      }
      if (x < width * 0.5) {
        gLeft += lum;
        gLeftCount += 1;
      } else {
        gRight += lum;
        gRightCount += 1;
      }
    }
  }

  const localMean = localLumSum / Math.max(1, localCount);
  const localVariance = Math.max(
    0,
    localLumSqSum / Math.max(1, localCount) - localMean * localMean
  );
  const localStd = Math.sqrt(localVariance);
  const globalMean = gLum / Math.max(1, gCount);

  // Blend local skin exposure (70%) + global scene luminance (30%)
  const ambientLuminance = clamp(localMean * 0.7 + globalMean * 0.3, 0.22, 0.96);

  // Adaptive exposure: studio reference (~0.66 lum) -> 1.0; dim scene -> 0.80; bright sunlit -> 1.12
  const exposureMultiplier = clamp(
    0.84 + (ambientLuminance - 0.34) * 0.52,
    0.78,
    1.15
  );

  // Key-light vector points TOWARD the brighter side of the body/scene
  const localDx = (sumRight - sumLeft) / 10;
  const localDy = (sumBottom - sumTop) / 10;
  const globalDx =
    gRight / Math.max(1, gRightCount) - gLeft / Math.max(1, gLeftCount);
  const globalDy =
    gBottom / Math.max(1, gBottomCount) - gTop / Math.max(1, gTopCount);

  // Gentle overhead daylight prior (-0.22, -0.58) keeps shadows physically grounded in flat light
  const rawLx = localDx * 3.8 + globalDx * 1.4 - 0.22;
  const rawLy = localDy * 3.8 + globalDy * 1.4 - 0.58;
  const mag = Math.hypot(rawLx, rawLy) || 1;

  const keyLightX = clamp(rawLx / mag, -0.92, 0.92);
  const keyLightY = clamp(rawLy / mag, -0.95, 0.65);

  // Warmth centered around typical warm-neutral skin/ivory delta (~0.16)
  const avgWarmDelta = warmSum / Math.max(1, localCount);
  const warmth = clamp((avgWarmDelta - 0.16) * 2.4, -0.8, 0.8);

  // Subtle scene-matched contrast (soft diffuse studio vs crisp sunlit)
  const contrast = clamp(0.96 + localStd * 0.55, 0.94, 1.12);

  return {
    ambientLuminance,
    exposureMultiplier,
    keyLightX,
    keyLightY,
    warmth,
    contrast,
    skinRgb: rawSkin,
  };
}

/**
 * Smoothly blends two SceneLightingEstimate snapshots so real-time camera
 * lighting adaptation glides seamlessly without flicker.
 */
export function lerpSceneLighting(
  prev: SceneLightingEstimate,
  next: SceneLightingEstimate,
  alpha: number
): SceneLightingEstimate {
  const a = clamp(alpha, 0, 1);
  const inv = 1 - a;
  return {
    ambientLuminance: prev.ambientLuminance * inv + next.ambientLuminance * a,
    exposureMultiplier:
      prev.exposureMultiplier * inv + next.exposureMultiplier * a,
    keyLightX: prev.keyLightX * inv + next.keyLightX * a,
    keyLightY: prev.keyLightY * inv + next.keyLightY * a,
    warmth: prev.warmth * inv + next.warmth * a,
    contrast: prev.contrast * inv + next.contrast * a,
    skinRgb: {
      r: Math.round(prev.skinRgb.r * inv + next.skinRgb.r * a),
      g: Math.round(prev.skinRgb.g * inv + next.skinRgb.g * a),
      b: Math.round(prev.skinRgb.b * inv + next.skinRgb.b * a),
    },
  };
}

// Reusable tiny offscreen canvas for <0.3ms frame sampling without GC pressure
let probeCanvas: HTMLCanvasElement | null = null;

/**
 * Downsamples the current video or photo frame into a compact RGBA buffer
 * (max 160px on the longest side) suitable for real-time lighting & skin-edge sampling.
 */
export function sampleBackgroundFrameBuffer(
  source: HTMLImageElement | HTMLVideoElement,
  sourceWidth: number,
  sourceHeight: number,
  mirror: boolean
): SampledFrameBuffer | null {
  if (
    typeof document === "undefined" ||
    sourceWidth <= 0 ||
    sourceHeight <= 0
  ) {
    return null;
  }

  const maxSide = 160;
  const scale = Math.min(1, maxSide / Math.max(sourceWidth, sourceHeight));
  const w = Math.max(16, Math.round(sourceWidth * scale));
  const h = Math.max(16, Math.round(sourceHeight * scale));

  if (!probeCanvas) {
    probeCanvas = document.createElement("canvas");
  }
  if (probeCanvas.width !== w || probeCanvas.height !== h) {
    probeCanvas.width = w;
    probeCanvas.height = h;
  }

  const ctx = probeCanvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;

  try {
    ctx.save();
    ctx.clearRect(0, 0, w, h);
    if (mirror) {
      ctx.translate(w, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(source, 0, 0, w, h);
    ctx.restore();
    const imgData = ctx.getImageData(0, 0, w, h);
    return { data: imgData.data, width: w, height: h };
  } catch {
    // Tainted cross-origin image fallback
    return null;
  }
}

/**
 * Stateful throttled tracker for live 60fps camera sessions (updates probe every ~180ms
 * and smoothly interpolates lighting without frame drops).
 */
export class SceneLightingTracker {
  private current: SceneLightingEstimate = DEFAULT_SCENE_LIGHTING;
  private hasEstimate = false;
  private lastSampleMs = 0;

  reset(): void {
    this.current = DEFAULT_SCENE_LIGHTING;
    this.hasEstimate = false;
    this.lastSampleMs = 0;
  }

  update(
    buffer: SampledFrameBuffer | null,
    focusXNorm: number,
    focusYNorm: number,
    nowMs: number,
    forceImmediate = false
  ): SceneLightingEstimate {
    if (!buffer) return this.current;
    if (!forceImmediate && this.hasEstimate && nowMs - this.lastSampleMs < 180) {
      return this.current;
    }

    this.lastSampleMs = nowMs;
    const raw = analyzeSceneLightingFromPixels({
      data: buffer.data,
      width: buffer.width,
      height: buffer.height,
      focusXNorm,
      focusYNorm,
    });

    if (!this.hasEstimate || forceImmediate) {
      this.current = raw;
      this.hasEstimate = true;
    } else {
      this.current = lerpSceneLighting(this.current, raw, 0.25);
    }

    return this.current;
  }

  getCurrent(): SceneLightingEstimate {
    return this.current;
  }
}
