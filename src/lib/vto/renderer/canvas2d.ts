import {
  DEFAULT_SCENE_LIGHTING,
  DEFAULT_SKIN_OCCLUSION,
  type RgbColor,
  type SceneLightingEstimate,
  type SkinOcclusionProfile,
  type VtoFitMode,
  type VtoMaterialType,
  type VtoPlacementTransform,
} from "@/lib/vto/types";
import {
  analyzeSceneLightingFromPixels,
  type SampledFrameBuffer,
} from "@/lib/vto/renderer/lighting";
import { analyzeSkinOcclusionFromPixels } from "@/lib/vto/renderer/occlusion";

const imageCache = new Map<string, Promise<HTMLImageElement>>();

export function loadCorsImage(url: string): Promise<HTMLImageElement> {
  const existing = imageCache.get(url);
  if (existing) return existing;

  const promise = new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new window.Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => {
      imageCache.delete(url);
      reject(new Error(`Failed to load VTO asset: ${url}`));
    };
    img.src = url;
  });

  imageCache.set(url, promise);
  return promise;
}

export interface CylindricalSlice {
  /** Normalized source strip start X (0..1) */
  srcU0: number;
  /** Normalized source strip end X (0..1) */
  srcU1: number;
  /** Destination left X in local buffer pixels */
  dstX: number;
  /** Destination strip width in local buffer pixels */
  dstW: number;
  /** Destination vertical arch offset at strip start (x0) */
  dstY0: number;
  /** Destination vertical arch offset at strip end (x1) */
  dstY1: number;
  /** Vertical affine shear slope (dy/dx) for C1-continuous smooth curved edges */
  shearY: number;
  /** Destination vertical arch offset at strip midpoint */
  dstYOffset: number;
  /** Destination height scale (subtle perspective taper at curved edges) */
  dstHScale: number;
  /** Signed normalized cylinder position (-1..+1) */
  uCenter: number;
  /** Surface normal Z toward camera (cos(theta), 0..1) for Lambertian shading */
  normalZ: number;
}

function clamp(v: number, min: number, max: number): number {
  if (!Number.isFinite(v)) return min;
  return Math.min(max, Math.max(min, v));
}

/**
 * Pure geometry solver projecting a straight front-worn bracelet or ring texture
 * onto a 3D curved cylindrical surface with perspective arch and foreshortening.
 *
 * - Keeps `centerRigidSpan` (e.g. a solitaire diamond setting) flat & undistorted
 *   while smoothly bending the metal band around the wrist or finger silhouette.
 * - Foreshortens outer strips (`sin(theta)`) so flush-set diamonds and edges compress
 *   naturally as they wrap around the cylinder sides.
 * - Produces zero-mean vertical arch offsets (`dy`) so the piece remains locked to its anchor.
 */
export function computeCylindricalSlices(params: {
  widthPx: number;
  archFactor: number;
  wrapStrength: number;
  centerRigidSpan?: number;
  sliceCount?: number;
}): CylindricalSlice[] {
  const {
    widthPx,
    archFactor,
    wrapStrength,
    centerRigidSpan = 0,
    sliceCount = 32,
  } = params;

  const n = Math.max(8, Math.min(48, Math.round(sliceCount)));
  const safeWrap = clamp(wrapStrength, 0, 1);
  const safeArch = clamp(archFactor, -0.35, 0.35);
  const rigidHalf = clamp(centerRigidSpan * 0.5, 0, 0.32);

  // Max cylinder half-angle in radians (~40deg at low wrap up to ~74deg at full wrap)
  const maxTheta = (Math.PI / 2) * (0.44 + 0.38 * safeWrap);
  const sinMax = Math.sin(maxTheta) || 1;
  const archPx = widthPx * safeArch;

  // Monotonic mapping from linear u in [-1, 1] -> foreshortened X in [-1, 1]
  const mapX = (u: number): number => {
    const absU = Math.abs(u);
    const sign = u < 0 ? -1 : 1;
    if (safeWrap <= 0.02) return u;

    // Linear in rigid center zone, smoothly blended to sinusoidal wrap outside
    if (absU <= rigidHalf) {
      return u;
    }
    const t = (absU - rigidHalf) / Math.max(0.001, 1 - rigidHalf);
    const theta = t * maxTheta;
    const curved = Math.sin(theta) / sinMax;
    const blended = t * (1 - safeWrap * 0.52) + curved * (safeWrap * 0.52);
    return sign * (rigidHalf + blended * (1 - rigidHalf));
  };

  // Vertical perspective arch profile (bowed at center, curving back at edges)
  const mapArchY = (u: number): number => {
    const absU = Math.abs(u);
    if (Math.abs(archPx) < 0.25) return 0;
    const eff =
      absU <= rigidHalf
        ? 0
        : (absU - rigidHalf) / Math.max(0.001, 1 - rigidHalf);
    // Smooth cosine cylinder elevation: +0.5*archPx at center, -0.5*archPx at wrap edges
    const elev = Math.cos(eff * (Math.PI / 2));
    return archPx * (elev - 0.48);
  };

  const slices: CylindricalSlice[] = [];
  for (let i = 0; i < n; i++) {
    const srcU0 = i / n;
    const srcU1 = (i + 1) / n;
    const u0 = srcU0 * 2 - 1;
    const u1 = srcU1 * 2 - 1;
    const uMid = (u0 + u1) * 0.5;

    const x0 = ((mapX(u0) + 1) * 0.5) * widthPx;
    const x1 = ((mapX(u1) + 1) * 0.5) * widthPx;
    const dstW = Math.max(0.6, x1 - x0);
    const dstY0 = mapArchY(u0);
    const dstY1 = mapArchY(u1);
    const shearY = (dstY1 - dstY0) / dstW;

    const absU = Math.abs(uMid);
    const eff =
      absU <= rigidHalf
        ? 0
        : (absU - rigidHalf) / Math.max(0.001, 1 - rigidHalf);
    const normalZ = Math.cos(eff * maxTheta);
    const dstHScale = 1 - 0.065 * eff * eff * safeWrap;

    slices.push({
      srcU0,
      srcU1,
      dstX: x0,
      dstW,
      dstY0,
      dstY1,
      shearY,
      dstYOffset: (dstY0 + dstY1) * 0.5,
      dstHScale,
      uCenter: uMid,
      normalZ,
    });
  }

  return slices;
}

interface MaterialShaderSpec {
  specularColor: string;
  specularAlpha: number;
  specularWidth: number;
  edgeShadowAlpha: number;
  skinBounceAlpha: number;
  warmTintBias: number;
}

function getMaterialSpec(material?: VtoMaterialType): MaterialShaderSpec {
  switch (material) {
    case "platinum":
      return {
        specularColor: "250, 252, 255",
        specularAlpha: 0.32,
        specularWidth: 0.14,
        edgeShadowAlpha: 0.58,
        skinBounceAlpha: 0.12,
        warmTintBias: -0.06,
      };
    case "rose-gold":
      return {
        specularColor: "255, 244, 236",
        specularAlpha: 0.28,
        specularWidth: 0.16,
        edgeShadowAlpha: 0.6,
        skinBounceAlpha: 0.16,
        warmTintBias: 0.06,
      };
    case "yellow-gold":
      return {
        specularColor: "255, 251, 230",
        specularAlpha: 0.32,
        specularWidth: 0.15,
        edgeShadowAlpha: 0.62,
        skinBounceAlpha: 0.16,
        warmTintBias: 0.07,
      };
    case "pearl-gold":
      return {
        specularColor: "255, 251, 240",
        specularAlpha: 0.14,
        specularWidth: 0.22,
        edgeShadowAlpha: 0.38,
        skinBounceAlpha: 0.13,
        warmTintBias: 0.04,
      };
    case "champagne-gold":
    default:
      return {
        specularColor: "255, 251, 236",
        specularAlpha: 0.3,
        specularWidth: 0.16,
        edgeShadowAlpha: 0.62,
        skinBounceAlpha: 0.16,
        warmTintBias: 0.05,
      };
  }
}

export interface RenderFrameParams {
  canvas: HTMLCanvasElement;
  backgroundSource: HTMLImageElement | HTMLVideoElement;
  backgroundWidth: number;
  backgroundHeight: number;
  mirrorBackground: boolean;
  fitMode?: VtoFitMode;
  placements: readonly VtoPlacementTransform[];
  assetImages: ReadonlyMap<string, HTMLImageElement>;
  brightness: number;
  /** Optional sampled low-res RGBA frame buffer for automatic lighting + skin-edge occlusion */
  frameBuffer?: SampledFrameBuffer | null;
  /** Optional pre-smoothed lighting estimate (e.g. from SceneLightingTracker in live video) */
  lightingOverride?: SceneLightingEstimate | null;
  /** Enable automatic ambient exposure & color-temperature matching (default true) */
  autoLighting?: boolean;
}

// Reusable offscreen buffers to prevent per-frame GC allocation at 60fps
let metalBuffer: HTMLCanvasElement | null = null;
let shadowBuffer: HTMLCanvasElement | null = null;

function ensureBuffer(
  existing: HTMLCanvasElement | null,
  w: number,
  h: number
): HTMLCanvasElement {
  const buf = existing ?? document.createElement("canvas");
  if (buf.width !== w || buf.height !== h) {
    buf.width = w;
    buf.height = h;
  }
  return buf;
}

function getMetalBuffer(w: number, h: number): HTMLCanvasElement {
  metalBuffer = ensureBuffer(metalBuffer, w, h);
  return metalBuffer;
}

function getShadowBuffer(w: number, h: number): HTMLCanvasElement {
  shadowBuffer = ensureBuffer(shadowBuffer, w, h);
  return shadowBuffer;
}

/**
 * Computes warm subsurface skin-shadow RGB derived from the actual skin tone under the piece.
 * Real shadows on skin are warm sienna/umber — never flat cold gray.
 */
function buildWarmSkinShadowRgba(skin: RgbColor, alpha: number): string {
  const r = clamp(Math.round(skin.r * 0.42), 28, 105);
  const g = clamp(Math.round(skin.g * 0.33), 20, 82);
  const b = clamp(Math.round(skin.b * 0.28), 16, 68);
  return `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;
}

/**
 * Draws the source jewelry asset into an offscreen buffer with either:
 * - Curved 3D cylindrical strip projection (for bracelets & rings)
 * - Clean direct projection (for earrings & necklaces)
 */
function drawWarpedAssetToBuffer(params: {
  ctx: CanvasRenderingContext2D;
  asset: HTMLImageElement;
  bufW: number;
  bufH: number;
  padX: number;
  padY: number;
  overlayW: number;
  overlayH: number;
  useCylinderWarp: boolean;
  archFactor: number;
  wrapStrength: number;
  centerRigidSpan: number;
}): void {
  const {
    ctx,
    asset,
    bufW,
    bufH,
    padX,
    padY,
    overlayW,
    overlayH,
    useCylinderWarp,
    archFactor,
    wrapStrength,
    centerRigidSpan,
  } = params;

  ctx.clearRect(0, 0, bufW, bufH);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";

  if (!useCylinderWarp || overlayW < 12) {
    ctx.drawImage(asset, padX, padY, overlayW, overlayH);
    return;
  }

  const slices = computeCylindricalSlices({
    widthPx: overlayW,
    archFactor,
    wrapStrength,
    centerRigidSpan,
    sliceCount: overlayW > 140 ? 44 : 28,
  });

  const natW = asset.naturalWidth;
  const natH = asset.naturalHeight;

  for (const s of slices) {
    const sx = clamp(s.srcU0 * natW, 0, Math.max(0, natW - 0.5));
    const sw = Math.min(
      Math.max(0.5, natW - sx),
      Math.max(0.5, (s.srcU1 - s.srcU0) * natW)
    );
    const sh = overlayH * s.dstHScale;
    const yStart = padY + s.dstY0 + (overlayH - sh) * 0.5;

    // Affine vertical shear keeps adjacent curved strips C0/C1-continuous with zero staircase artifacts
    ctx.save();
    ctx.transform(1, s.shearY, 0, 1, padX + s.dstX, yStart);
    ctx.drawImage(asset, sx, 0, sw, natH, 0, 0, s.dstW + 0.55, sh);
    ctx.restore();
  }
}

/**
 * High-DPI Photorealistic Canvas 2D Jewelry Compositor.
 *
 * Implements multi-pass physical integration:
 * 1. Scene lighting & local skin sampling (ambient luminance, warmth, key-light direction)
 * 2. Anatomical skin-boundary occlusion analysis (prevents shadows bleeding off wrists/fingers)
 * 3. Curved 3D cylindrical strip-mesh warping for bracelets & rings (with rigid center-gem preservation)
 * 4. Skin-clipped dual-layer warm `multiply` contact + directional cast shadows
 * 5. Directional cylindrical diffuse shading, warm skin-bounce reflection, color-temp glaze & restrained metallic specular
 * 6. Category-specific occlusion masking (wrist/finger wrap-tuck, behind-neck chain fade, through-lobe hoop occlusion & piercing shadow)
 */
export function renderVtoFrame(params: RenderFrameParams): void {
  const {
    canvas,
    backgroundSource,
    backgroundWidth,
    backgroundHeight,
    mirrorBackground,
    fitMode = "cover",
    placements,
    assetImages,
    brightness,
    frameBuffer = null,
    lightingOverride = null,
    autoLighting = true,
  } = params;

  const ctx = canvas.getContext("2d");
  if (
    !ctx ||
    !Number.isFinite(backgroundWidth) ||
    !Number.isFinite(backgroundHeight) ||
    backgroundWidth <= 0 ||
    backgroundHeight <= 0
  ) {
    return;
  }

  const cssWidth = canvas.clientWidth || 640;
  const cssHeight = canvas.clientHeight || 800;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const targetW = Math.round(cssWidth * dpr);
  const targetH = Math.round(cssHeight * dpr);

  if (canvas.width !== targetW || canvas.height !== targetH) {
    canvas.width = targetW;
    canvas.height = targetH;
  }

  ctx.save();
  ctx.clearRect(0, 0, targetW, targetH);

  // Subtle warm champagne studio backdrop behind letterboxed contain photos
  if (fitMode === "contain") {
    ctx.fillStyle = "#F0E9DE";
    ctx.fillRect(0, 0, targetW, targetH);
  }

  // Compute exact aspect-preserving draw rect
  const srcRatio = backgroundWidth / backgroundHeight;
  const dstRatio = targetW / targetH;
  let drawW = targetW;
  let drawH = targetH;
  let offsetX = 0;
  let offsetY = 0;

  if (fitMode === "contain") {
    if (srcRatio > dstRatio) {
      drawW = targetW;
      drawH = targetW / srcRatio;
      offsetY = (targetH - drawH) / 2;
    } else {
      drawH = targetH;
      drawW = targetH * srcRatio;
      offsetX = (targetW - drawW) / 2;
    }
  } else if (srcRatio > dstRatio) {
    drawH = targetH;
    drawW = targetH * srcRatio;
    offsetX = (targetW - drawW) / 2;
  } else {
    drawW = targetW;
    drawH = targetW / srcRatio;
    offsetY = (targetH - drawH) / 2;
  }

  // Draw backdrop (mirrored for front selfie camera)
  ctx.save();
  if (mirrorBackground) {
    ctx.translate(targetW, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(backgroundSource, offsetX, offsetY, drawW, drawH);
  ctx.restore();

  // Clip all jewelry compositing cleanly inside the drawn photo/video frame
  ctx.save();
  ctx.beginPath();
  ctx.rect(offsetX, offsetY, drawW, drawH);
  ctx.clip();

  // Sort back-to-front if zDepth is provided (higher zDepth = further from camera -> drawn first)
  const sortedPlacements =
    placements.length > 1
      ? [...placements].sort((a, b) => (b.zDepth ?? 0) - (a.zDepth ?? 0))
      : placements;

  for (const placement of sortedPlacements) {
    const asset = assetImages.get(placement.assetUrl);
    if (!asset || asset.naturalWidth === 0 || placement.opacity <= 0.01) {
      continue;
    }

    const normX = mirrorBackground ? 1 - placement.x : placement.x;
    const px = offsetX + normX * drawW;
    const py = offsetY + placement.y * drawH;
    const overlayW = Math.max(4, placement.widthNorm * drawW);
    const overlayH = Math.max(
      4,
      overlayW * (asset.naturalHeight / asset.naturalWidth)
    );
    const rot = mirrorBackground
      ? -placement.rotationRad
      : placement.rotationRad;
    // When selfie camera mirrors the canvas horizontally, left/right ear positions swap
    // across the screen center, so asymmetric earrings must also flip horizontally to face naturally.
    const effectiveFlipX =
      mirrorBackground && placement.jewelryType === "earring"
        ? !placement.flipX
        : Boolean(placement.flipX);
    const sx = (placement.scaleX ?? 1) * (effectiveFlipX ? -1 : 1);
    const sy = placement.scaleY ?? 1;

    // 1. Resolve per-placement Scene Lighting & Skin-Boundary Occlusion
    const lighting: SceneLightingEstimate =
      lightingOverride ??
      (frameBuffer
        ? analyzeSceneLightingFromPixels({
            data: frameBuffer.data,
            width: frameBuffer.width,
            height: frameBuffer.height,
            focusXNorm: normX,
            focusYNorm: placement.y,
            spanNorm: clamp(placement.widthNorm * 1.15, 0.1, 0.35),
          })
        : DEFAULT_SCENE_LIGHTING);

    const occlusion: SkinOcclusionProfile = frameBuffer
      ? analyzeSkinOcclusionFromPixels({
          data: frameBuffer.data,
          width: frameBuffer.width,
          height: frameBuffer.height,
          placement,
          mirrorBackground,
        })
      : DEFAULT_SKIN_OCCLUSION;

    // Transform scene key-light vector into local rotated jewelry coordinates
    const cosNegR = Math.cos(-rot);
    const sinNegR = Math.sin(-rot);
    const rawLocalLx =
      lighting.keyLightX * cosNegR - lighting.keyLightY * sinNegR;
    const rawLocalLy =
      lighting.keyLightX * sinNegR + lighting.keyLightY * cosNegR;
    // Account for horizontal mirroring (`effectiveFlipX`)
    const localLx = effectiveFlipX ? -rawLocalLx : rawLocalLx;
    const localLy = rawLocalLy;

    const isCylindrical =
      Boolean(placement.wrapShading) ||
      placement.jewelryType === "bracelet" ||
      placement.jewelryType === "ring";
    const archFactor = isCylindrical
      ? (placement.archFactor ??
        (placement.jewelryType === "bracelet" ? 0.14 : 0.08))
      : 0;
    const wrapStrength = isCylindrical
      ? (placement.wrapStrength ??
        (placement.jewelryType === "bracelet" ? 0.85 : 0.78))
      : 0;
    const centerRigidSpan = placement.centerRigidSpan ?? 0;

    // Allocate padded offscreen workspace with uniform cap scaling so close-up Retina frames
    // never shrink innerW/innerH to <= 0 or divide by zero.
    const rawPadX = Math.max(10, overlayW * 0.12);
    const rawPadY = Math.max(
      12,
      overlayW * Math.abs(archFactor) * 0.65 + overlayH * 0.16
    );
    const bufScale = Math.min(
      1,
      1152 / (overlayW + rawPadX * 2),
      1152 / (overlayH + rawPadY * 2)
    );
    const padX = Math.max(2, Math.ceil(rawPadX * bufScale));
    const padY = Math.max(2, Math.ceil(rawPadY * bufScale));
    const innerW = Math.max(1, overlayW * bufScale);
    const innerH = Math.max(1, overlayH * bufScale);
    const bufW = Math.max(padX * 2 + 1, Math.ceil(innerW + padX * 2));
    const bufH = Math.max(padY * 2 + 1, Math.ceil(innerH + padY * 2));
    const drawScaleX = innerW / overlayW;
    const drawScaleY = innerH / overlayH;

    const metalCanvas = getMetalBuffer(bufW, bufH);
    const metalCtx = metalCanvas.getContext("2d");
    const shadowCanvas = getShadowBuffer(bufW, bufH);
    const shadowCtx = shadowCanvas.getContext("2d");

    if (!metalCtx || !shadowCtx) continue;

    // 2. Render Curved / Warped Jewelry Texture into metalBuffer
    const effectiveBrightness = clamp(
      autoLighting ? brightness * lighting.exposureMultiplier : brightness,
      0.68,
      1.32
    );
    // Slight rich metallic micro-contrast boost so 18K gold / platinum keeps jewel-like depth against skin
    const effectiveContrast = clamp(
      (autoLighting ? lighting.contrast : 1.04) * (isCylindrical ? 1.07 : 1.03),
      0.98,
      1.18
    );

    metalCtx.save();
    metalCtx.filter = `brightness(${effectiveBrightness.toFixed(3)}) contrast(${effectiveContrast.toFixed(3)}) saturate(1.06)`;
    drawWarpedAssetToBuffer({
      ctx: metalCtx,
      asset,
      bufW,
      bufH,
      padX,
      padY,
      overlayW: innerW,
      overlayH: innerH,
      useCylinderWarp: isCylindrical,
      archFactor,
      wrapStrength,
      centerRigidSpan,
    });
    metalCtx.restore();

    const materialSpec = getMaterialSpec(placement.materialType);

    // 3. Build Matching Curved Silhouette Shadow Mask in shadowBuffer
    shadowCtx.save();
    shadowCtx.clearRect(0, 0, bufW, bufH);
    shadowCtx.globalCompositeOperation = "source-over";
    shadowCtx.drawImage(metalCanvas, 0, 0);
    shadowCtx.globalCompositeOperation = "source-in";
    shadowCtx.fillStyle = buildWarmSkinShadowRgba(lighting.skinRgb, 1);
    shadowCtx.fillRect(0, 0, bufW, bufH);
    shadowCtx.restore();

    // 4. Material-Aware PBR-Inspired Shading inside metalBuffer (`source-atop` keeps alpha exact)
    metalCtx.save();

    if (isCylindrical) {
      // 4A. Directional cylindrical environment shading + deep bronze-dark wrap-around fresnel edges
      const litPeak = clamp(0.5 + localLx * 0.24, 0.28, 0.72);
      const darkReflectionStop = clamp(
        litPeak + (localLx >= 0 ? -0.22 : 0.22),
        0.16,
        0.84
      );
      const leftDark = clamp(
        materialSpec.edgeShadowAlpha *
          (0.76 + 0.4 * wrapStrength) *
          (localLx > 0 ? 1.15 : 0.9),
        0.26,
        0.74
      );
      const rightDark = clamp(
        materialSpec.edgeShadowAlpha *
          (0.76 + 0.4 * wrapStrength) *
          (localLx < 0 ? 1.15 : 0.9),
        0.26,
        0.74
      );

      metalCtx.globalCompositeOperation = "source-atop";
      const cylGrad = metalCtx.createLinearGradient(padX, 0, padX + innerW, 0);
      cylGrad.addColorStop(0, `rgba(22, 14, 7, ${leftDark.toFixed(3)})`);
      cylGrad.addColorStop(
        0.075,
        `rgba(34, 22, 11, ${(leftDark * 0.62).toFixed(3)})`
      );
      cylGrad.addColorStop(
        0.18,
        `rgba(42, 27, 14, ${(leftDark * 0.24).toFixed(3)})`
      );
      cylGrad.addColorStop(
        darkReflectionStop,
        "rgba(48, 32, 16, 0.14)"
      );
      cylGrad.addColorStop(litPeak, "rgba(255, 252, 244, 0.06)");
      cylGrad.addColorStop(
        0.82,
        `rgba(42, 27, 14, ${(rightDark * 0.24).toFixed(3)})`
      );
      cylGrad.addColorStop(
        0.925,
        `rgba(34, 22, 11, ${(rightDark * 0.62).toFixed(3)})`
      );
      cylGrad.addColorStop(1, `rgba(22, 14, 7, ${rightDark.toFixed(3)})`);
      metalCtx.fillStyle = cylGrad;
      metalCtx.fillRect(0, 0, bufW, bufH);

      // 4B. Subtle contact-edge underside bevel + warm skin-bounce reflection
      const bounceGrad = metalCtx.createLinearGradient(
        0,
        padY,
        0,
        padY + innerH
      );
      const bounceAlpha = materialSpec.skinBounceAlpha;
      const bounceFromBottom = localLy <= 0;
      if (bounceFromBottom) {
        bounceGrad.addColorStop(0, "rgba(255, 252, 245, 0.08)");
        bounceGrad.addColorStop(0.24, "rgba(255,255,255,0)");
        bounceGrad.addColorStop(0.65, "rgba(255,255,255,0)");
        bounceGrad.addColorStop(
          0.88,
          `rgba(${lighting.skinRgb.r}, ${lighting.skinRgb.g}, ${lighting.skinRgb.b}, ${bounceAlpha.toFixed(3)})`
        );
        bounceGrad.addColorStop(1, "rgba(38, 24, 12, 0.28)");
      } else {
        bounceGrad.addColorStop(0, "rgba(38, 24, 12, 0.28)");
        bounceGrad.addColorStop(
          0.12,
          `rgba(${lighting.skinRgb.r}, ${lighting.skinRgb.g}, ${lighting.skinRgb.b}, ${bounceAlpha.toFixed(3)})`
        );
        bounceGrad.addColorStop(0.35, "rgba(255,255,255,0)");
        bounceGrad.addColorStop(0.76, "rgba(255,255,255,0)");
        bounceGrad.addColorStop(1, "rgba(255, 252, 245, 0.08)");
      }
      metalCtx.fillStyle = bounceGrad;
      metalCtx.fillRect(0, 0, bufW, bufH);

      // 4C. Crisp realistic key-light metallic specular ribbon along upper curved ridge
      const specCenter = clamp(0.5 + localLx * 0.26, 0.24, 0.76);
      const specHalf = materialSpec.specularWidth * 0.5;
      const specGrad = metalCtx.createLinearGradient(padX, 0, padX + innerW, 0);
      specGrad.addColorStop(0, "rgba(255,255,255,0)");
      specGrad.addColorStop(
        clamp(specCenter - specHalf, 0.02, 0.96),
        "rgba(255,255,255,0)"
      );
      specGrad.addColorStop(
        specCenter,
        `rgba(${materialSpec.specularColor}, ${materialSpec.specularAlpha.toFixed(3)})`
      );
      specGrad.addColorStop(
        clamp(specCenter + specHalf, 0.04, 0.98),
        "rgba(255,255,255,0)"
      );
      specGrad.addColorStop(1, "rgba(255,255,255,0)");

      metalCtx.globalCompositeOperation = "source-atop";
      metalCtx.fillStyle = specGrad;
      metalCtx.fillRect(0, 0, bufW, bufH);
    } else if (placement.jewelryType === "necklace") {
      // Subtle directional collarbone shading & upper-neck side falloff
      metalCtx.globalCompositeOperation = "source-atop";
      const neckGrad = metalCtx.createLinearGradient(0, padY, 0, padY + innerH);
      neckGrad.addColorStop(0, "rgba(38, 26, 18, 0.34)");
      neckGrad.addColorStop(0.24, "rgba(38, 26, 18, 0.08)");
      neckGrad.addColorStop(0.65, "rgba(255, 250, 240, 0.03)");
      neckGrad.addColorStop(
        1,
        `rgba(${lighting.skinRgb.r}, ${lighting.skinRgb.g}, ${lighting.skinRgb.b}, 0.09)`
      );
      metalCtx.fillStyle = neckGrad;
      metalCtx.fillRect(0, 0, bufW, bufH);
    } else if (placement.jewelryType === "earring") {
      // Subtle directional ambient shade on earrings matching face lighting
      metalCtx.globalCompositeOperation = "source-atop";
      const earGrad = metalCtx.createLinearGradient(padX, 0, padX + innerW, 0);
      const lAlpha = localLx > 0 ? 0.16 : 0.03;
      const rAlpha = localLx < 0 ? 0.16 : 0.03;
      earGrad.addColorStop(0, `rgba(34, 24, 16, ${lAlpha.toFixed(3)})`);
      earGrad.addColorStop(0.5, "rgba(255, 250, 242, 0.04)");
      earGrad.addColorStop(1, `rgba(34, 24, 16, ${rAlpha.toFixed(3)})`);
      metalCtx.fillStyle = earGrad;
      metalCtx.fillRect(0, 0, bufW, bufH);
    }

    // 4D. Subtle scene color-temperature harmonization (warm room vs cool daylight)
    if (autoLighting) {
      const tempDelta = lighting.warmth + materialSpec.warmTintBias;
      if (Math.abs(tempDelta) > 0.06) {
        metalCtx.globalCompositeOperation = "source-atop";
        const alpha = clamp(Math.abs(tempDelta) * 0.09, 0, 0.09);
        metalCtx.fillStyle =
          tempDelta > 0
            ? `rgba(255, 224, 186, ${alpha.toFixed(3)})`
            : `rgba(204, 226, 255, ${alpha.toFixed(3)})`;
        metalCtx.fillRect(0, 0, bufW, bufH);
      }
    }

    // 5. Category-Specific Anatomical Occlusion Masks (`destination-out`)
    if (isCylindrical && wrapStrength > 0.15) {
      // Solid precious metal stays 100% opaque around the wrist/finger contour; only a 0.9px AA micro-edge
      metalCtx.globalCompositeOperation = "destination-out";
      const tuckPx = Math.max(0.8, Math.min(1.6, innerW * 0.006));

      const leftTuck = metalCtx.createLinearGradient(padX, 0, padX + tuckPx, 0);
      leftTuck.addColorStop(0, "rgba(0,0,0,0.22)");
      leftTuck.addColorStop(1, "rgba(0,0,0,0)");
      metalCtx.fillStyle = leftTuck;
      metalCtx.fillRect(0, 0, padX + tuckPx, bufH);

      const rightTuck = metalCtx.createLinearGradient(
        padX + innerW - tuckPx,
        0,
        padX + innerW,
        0
      );
      rightTuck.addColorStop(0, "rgba(0,0,0,0)");
      rightTuck.addColorStop(1, "rgba(0,0,0,0.22)");
      metalCtx.fillStyle = rightTuck;
      metalCtx.fillRect(padX + innerW - tuckPx, 0, tuckPx + padX, bufH);
    } else if (placement.jewelryType === "necklace") {
      // Smooth behind-the-neck occlusion fade along top chain tips
      metalCtx.globalCompositeOperation = "destination-out";
      const fadeH = innerH * clamp(occlusion.neckEdgeFadeTop || 0.22, 0.14, 0.3);
      const topFade = metalCtx.createLinearGradient(0, padY, 0, padY + fadeH);
      topFade.addColorStop(0, "rgba(0,0,0,0.92)");
      topFade.addColorStop(0.35, "rgba(0,0,0,0.42)");
      topFade.addColorStop(1, "rgba(0,0,0,0)");
      metalCtx.fillStyle = topFade;
      metalCtx.fillRect(0, 0, bufW, padY + fadeH);
    } else if (
      placement.jewelryType === "earring" &&
      placement.earringStyle === "hoop"
    ) {
      // Through-the-lobe occlusion mask on upper rear clasp so huggie hoops visibly thread through earlobe
      metalCtx.globalCompositeOperation = "destination-out";
      const ax = padX + innerW * placement.anchorX;
      const ay = padY + innerH * placement.anchorY;
      const maskR = Math.max(2, innerW * 0.24);
      const lobeMask = metalCtx.createRadialGradient(
        ax - maskR * 0.45,
        ay - maskR * 0.25,
        maskR * 0.1,
        ax - maskR * 0.35,
        ay - maskR * 0.15,
        maskR
      );
      lobeMask.addColorStop(0, "rgba(0,0,0,0.82)");
      lobeMask.addColorStop(0.65, "rgba(0,0,0,0.35)");
      lobeMask.addColorStop(1, "rgba(0,0,0,0)");
      metalCtx.fillStyle = lobeMask;
      metalCtx.beginPath();
      metalCtx.arc(ax - maskR * 0.35, ay - maskR * 0.15, maskR, 0, Math.PI * 2);
      metalCtx.fill();
    }

    metalCtx.restore();

    // 6. Composite onto Main Canvas: Skin-Clipped Shadows -> Photorealistic Jewelry
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(rot);
    ctx.scale(sx, sy);

    const anchorDrawLeft = -overlayW * placement.anchorX - padX / drawScaleX;
    const anchorDrawTop = -overlayH * placement.anchorY - padY / drawScaleY;
    const totalDrawW = bufW / drawScaleX;
    const totalDrawH = bufH / drawScaleY;

    // Directional shadow shift opposite the detected scene key light
    const shadowDirX = -localLx;
    const shadowDirY = -localLy;
    const tightShiftX = shadowDirX * clamp(overlayW * 0.012, 0.8, 2.6);
    const tightShiftY = shadowDirY * clamp(overlayW * 0.014, 1.0, 3.0);

    const castMultiplier =
      placement.jewelryType === "earring"
        ? 0.048
        : placement.raisedSetting
          ? 0.042
          : 0.032;
    const castShiftX = shadowDirX * clamp(overlayW * castMultiplier, 2.0, 9.0);
    const castShiftY = shadowDirY * clamp(overlayW * castMultiplier, 2.2, 10.0);

    // 6A. Skin-Clipped Dual-Layer Warm Multiply Shadows
    ctx.save();
    if (isCylindrical && occlusion.hasSkinBounds) {
      // Mask shadows strictly to the detected wrist/finger skin width (never bleed onto background!)
      const clipLeft = occlusion.leftEdgeNorm * overlayW;
      const clipRight = occlusion.rightEdgeNorm * overlayW;
      const clipSpan = Math.max(overlayW * 0.55, clipRight - clipLeft);
      ctx.beginPath();
      ctx.rect(
        clipLeft,
        anchorDrawTop - overlayH * 0.4,
        clipSpan,
        totalDrawH + overlayH * 0.8
      );
      ctx.clip();
    }

    ctx.globalCompositeOperation = "multiply";
    const supportsCtxFilter =
      typeof (ctx as { filter?: unknown }).filter === "string";

    // Layer 1A: Razor-tight ambient-occlusion contact crease right where metal presses onto skin
    const grooveBlur = clamp(overlayW * 0.008, 0.8, 2.0);
    ctx.globalAlpha = placement.opacity * (isCylindrical ? 0.54 : 0.36);
    if (supportsCtxFilter) {
      ctx.filter = `blur(${grooveBlur.toFixed(1)}px)`;
    } else {
      ctx.shadowColor = buildWarmSkinShadowRgba(lighting.skinRgb, 0.7);
      ctx.shadowBlur = grooveBlur * 1.4;
    }
    ctx.drawImage(
      shadowCanvas,
      anchorDrawLeft + tightShiftX * 0.55,
      anchorDrawTop + tightShiftY * 0.55,
      totalDrawW,
      totalDrawH
    );

    // Layer 1B: Tight warm contact shadow directly beneath the curved rim
    const contactBlur = clamp(overlayW * 0.018, 1.5, 4.2);
    ctx.globalAlpha = placement.opacity * (isCylindrical ? 0.34 : 0.26);
    if (supportsCtxFilter) {
      ctx.filter = `blur(${contactBlur.toFixed(1)}px)`;
    } else {
      ctx.shadowBlur = contactBlur * 1.4;
    }
    ctx.drawImage(
      shadowCanvas,
      anchorDrawLeft + tightShiftX * 1.15,
      anchorDrawTop + tightShiftY * 1.15,
      totalDrawW,
      totalDrawH
    );

    // Layer 2: Soft directional cast shadow away from key light
    const castBlur = clamp(
      overlayW * (placement.jewelryType === "earring" ? 0.055 : 0.04),
      3.0,
      11.5
    );
    ctx.globalAlpha = placement.opacity * (isCylindrical ? 0.25 : 0.2);
    if (supportsCtxFilter) {
      ctx.filter = `blur(${castBlur.toFixed(1)}px)`;
    } else {
      ctx.shadowBlur = castBlur * 1.25;
    }
    ctx.drawImage(
      shadowCanvas,
      anchorDrawLeft + castShiftX,
      anchorDrawTop + castShiftY,
      totalDrawW,
      totalDrawH
    );

    // Layer 3: Localized elevation shadow beneath raised solitaire diamond / pearl / piercing post
    if (supportsCtxFilter) ctx.filter = "none";
    ctx.shadowBlur = 0;
    if (placement.raisedSetting) {
      const rX = overlayW * (0.5 - placement.anchorX) + castShiftX * 0.7;
      const rY =
        (placement.jewelryType === "necklace"
          ? overlayH * (0.86 - placement.anchorY)
          : overlayH * (0.5 - placement.anchorY)) +
        castShiftY * 0.7;
      const rad = Math.max(4, overlayW * 0.16);
      const liftGrad = ctx.createRadialGradient(rX, rY, rad * 0.1, rX, rY, rad);
      liftGrad.addColorStop(0, buildWarmSkinShadowRgba(lighting.skinRgb, 0.3));
      liftGrad.addColorStop(1, "rgba(0,0,0,0)");
      ctx.globalAlpha = placement.opacity;
      ctx.fillStyle = liftGrad;
      ctx.beginPath();
      ctx.arc(rX, rY, rad, 0, Math.PI * 2);
      ctx.fill();
    } else if (placement.jewelryType === "earring") {
      // Micro piercing-point earlobe contact shadow at (0, 0)
      const pinR = Math.max(2.2, overlayW * 0.18);
      const pinGrad = ctx.createRadialGradient(0, 0, 0.5, 0, 0, pinR);
      pinGrad.addColorStop(0, buildWarmSkinShadowRgba(lighting.skinRgb, 0.44));
      pinGrad.addColorStop(1, "rgba(0,0,0,0)");
      ctx.globalAlpha = placement.opacity;
      ctx.fillStyle = pinGrad;
      ctx.beginPath();
      ctx.arc(0, 0, pinR, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();

    // 6B. Final Photorealistic Jewelry Layer
    ctx.save();
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = placement.opacity;
    ctx.filter = "none";
    ctx.drawImage(
      metalCanvas,
      anchorDrawLeft,
      anchorDrawTop,
      totalDrawW,
      totalDrawH
    );
    ctx.restore();

    ctx.restore();
  }

  ctx.restore();
  ctx.restore();
}

export function exportCanvasSnapshot(
  canvas: HTMLCanvasElement,
  filename: string
): Promise<boolean> {
  return new Promise<boolean>((resolve) => {
    try {
      const triggerDownload = (href: string, revokeAfter: boolean) => {
        const link = document.createElement("a");
        link.download = filename;
        link.href = href;
        link.style.display = "none";
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        if (revokeAfter) {
          setTimeout(() => URL.revokeObjectURL(href), 1500);
        }
        resolve(true);
      };

      if (typeof canvas.toBlob === "function") {
        canvas.toBlob((blob) => {
          if (!blob) {
            resolve(false);
            return;
          }
          const url = URL.createObjectURL(blob);
          triggerDownload(url, true);
        }, "image/png");
      } else {
        triggerDownload(canvas.toDataURL("image/png"), false);
      }
    } catch {
      resolve(false);
    }
  });
}
