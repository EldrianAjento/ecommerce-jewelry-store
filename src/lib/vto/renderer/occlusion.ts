import {
  DEFAULT_SKIN_OCCLUSION,
  type RgbColor,
  type SkinOcclusionProfile,
  type VtoPlacementTransform,
} from "@/lib/vto/types";

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

function readRgb(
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
 * Perceptual chroma-weighted RGB distance (emphasizes hue/chroma transitions
 * between human skin and non-skin backdrops while tolerating natural cylindrical
 * shading falloff across a wrist or finger).
 */
function skinToPixelDistance(skin: RgbColor, sample: RgbColor): number {
  // Normalized chromaticity difference (lighting-invariant skin vs linen/room background)
  const sSum = skin.r + skin.g + skin.b + 1;
  const pSum = sample.r + sample.g + sample.b + 1;
  const sr = skin.r / sSum;
  const sg = skin.g / sSum;
  const pr = sample.r / pSum;
  const pg = sample.g / pSum;
  const chromaDist = Math.hypot(sr - pr, sg - pg) * 320;

  // Luminance difference (captures crisp silhouette boundary against bright studio/sky or dark room)
  const sLum = 0.299 * skin.r + 0.587 * skin.g + 0.114 * skin.b;
  const pLum = 0.299 * sample.r + 0.587 * sample.g + 0.114 * sample.b;
  const lumDist = Math.abs(sLum - pLum) * 0.48;

  return chromaDist + lumDist;
}

/**
 * Pure pixel-buffer anatomical skin-boundary analyzer (DOM-free and unit-testable).
 *
 * Traces perpendicular skin-vs-background transitions along a bracelet's wrist axis
 * or a ring's finger axis so:
 * 1. Contact and directional cast shadows clip strictly to the real skin silhouette
 *    (preventing shadows from floating in mid-air outside the arm or finger).
 * 2. Cylindrical wrap-around darkening & edge-tuck occlusion hug the true arm/finger contour.
 * 3. Necklaces gracefully fade out where upper chains wrap behind the curved sides of the neck.
 */
export function analyzeSkinOcclusionFromPixels(params: {
  data: Uint8ClampedArray;
  width: number;
  height: number;
  placement: VtoPlacementTransform;
  mirrorBackground: boolean;
}): SkinOcclusionProfile {
  const { data, width, height, placement, mirrorBackground } = params;
  if (width < 8 || height < 8 || data.length < width * height * 4) {
    return DEFAULT_SKIN_OCCLUSION;
  }

  const jewelryType = placement.jewelryType;
  if (jewelryType === "necklace") {
    return {
      leftEdgeNorm: -0.49,
      rightEdgeNorm: 0.49,
      hasSkinBounds: false,
      neckEdgeFadeTop: 0.24,
    };
  }

  if (jewelryType === "earring") {
    return {
      leftEdgeNorm: -0.5,
      rightEdgeNorm: 0.5,
      hasSkinBounds: false,
      neckEdgeFadeTop: 0,
    };
  }

  // Bracelet or Ring: trace perpendicular cross-section across the wrist / finger
  const normX = mirrorBackground ? 1 - placement.x : placement.x;
  const cx = normX * width;
  const cy = placement.y * height;
  const overlayWpx = Math.max(6, placement.widthNorm * width);
  const rot = mirrorBackground ? -placement.rotationRad : placement.rotationRad;
  const cosR = Math.cos(rot);
  const sinR = Math.sin(rot);

  // Sample 3-line averaged strip along local X to reject skin pores / camera sensor noise
  const sampleAt = (u: number): RgbColor => {
    const localX = u * overlayWpx;
    let r = 0;
    let g = 0;
    let b = 0;
    const offsets = [-1.5, 0, 1.5];
    for (const localY of offsets) {
      const sx = cx + localX * cosR - localY * sinR;
      const sy = cy + localX * sinR + localY * cosR;
      const c = readRgb(data, width, height, sx, sy);
      r += c.r;
      g += c.g;
      b += c.b;
    }
    return { r: r / 3, g: g / 3, b: b / 3 };
  };

  // Core skin reference sampled from central 24% of the wrist / finger
  const coreSamples = [-0.12, -0.06, 0, 0.06, 0.12].map(sampleAt);
  const coreSkin: RgbColor = {
    r: coreSamples.reduce((s, c) => s + c.r, 0) / coreSamples.length,
    g: coreSamples.reduce((s, c) => s + c.g, 0) / coreSamples.length,
    b: coreSamples.reduce((s, c) => s + c.b, 0) / coreSamples.length,
  };

  // Walk outward left (-u) and right (+u) from center looking for clear skin-edge boundary
  const findBoundary = (dir: -1 | 1): { edge: number; found: boolean } => {
    const steps = 22;
    const maxU = 0.58;
    const threshold = jewelryType === "ring" ? 28 : 26;
    let consecutiveOut = 0;
    let firstOutU = 0.49;

    for (let i = 4; i <= steps; i++) {
      const u = (i / steps) * maxU * dir;
      const c = sampleAt(u);
      const dist = skinToPixelDistance(coreSkin, c);

      if (dist > threshold) {
        if (consecutiveOut === 0) firstOutU = Math.abs(u);
        consecutiveOut += 1;
        if (consecutiveOut >= 2) {
          // Clamp conservatively so noisy backgrounds never chop off the center of a piece
          const safeEdge = clamp(firstOutU, 0.34, 0.495);
          return { edge: safeEdge * dir, found: true };
        }
      } else {
        consecutiveOut = 0;
      }
    }

    return { edge: 0.495 * dir, found: false };
  };

  const left = findBoundary(-1);
  const right = findBoundary(1);

  return {
    leftEdgeNorm: left.edge,
    rightEdgeNorm: right.edge,
    hasSkinBounds: left.found || right.found,
    neckEdgeFadeTop: 0,
  };
}
