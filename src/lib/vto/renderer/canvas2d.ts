import type { VtoPlacementTransform } from "@/lib/vto/types";

const imageCache = new Map<string, Promise<HTMLImageElement>>();

export function loadCorsImage(url: string): Promise<HTMLImageElement> {
  const existing = imageCache.get(url);
  if (existing) return existing;

  const promise = new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new window.Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load VTO asset: ${url}`));
    img.src = url;
  });

  imageCache.set(url, promise);
  return promise;
}

export interface RenderFrameParams {
  canvas: HTMLCanvasElement;
  backgroundSource: HTMLImageElement | HTMLVideoElement;
  backgroundWidth: number;
  backgroundHeight: number;
  mirrorBackground: boolean;
  placements: readonly VtoPlacementTransform[];
  assetImages: ReadonlyMap<string, HTMLImageElement>;
  brightness: number;
}

/**
 * High-DPI Canvas 2D compositor drawing the model/photo/video backdrop with
 * aspect-cover framing and compositing realistic transparent jewelry assets
 * with subtle contact shadow and lighting harmony.
 */
export function renderVtoFrame(params: RenderFrameParams): void {
  const {
    canvas,
    backgroundSource,
    backgroundWidth,
    backgroundHeight,
    mirrorBackground,
    placements,
    assetImages,
    brightness,
  } = params;

  const ctx = canvas.getContext("2d");
  if (!ctx || backgroundWidth <= 0 || backgroundHeight <= 0) return;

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

  // Compute cover-crop rect so portrait/video fills stage cleanly
  const srcRatio = backgroundWidth / backgroundHeight;
  const dstRatio = targetW / targetH;
  let drawW = targetW;
  let drawH = targetH;
  let offsetX = 0;
  let offsetY = 0;

  if (srcRatio > dstRatio) {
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

  // Draw jewelry overlays mapped cleanly into the cover-cropped coordinate space
  for (const placement of placements) {
    const asset = assetImages.get(placement.assetUrl);
    if (!asset || asset.naturalWidth === 0 || placement.opacity <= 0.01) {
      continue;
    }

    const normX = mirrorBackground ? 1 - placement.x : placement.x;
    const px = offsetX + normX * drawW;
    const py = offsetY + placement.y * drawH;
    const overlayW = placement.widthNorm * drawW;
    const overlayH = overlayW * (asset.naturalHeight / asset.naturalWidth);
    const rot = mirrorBackground ? -placement.rotationRad : placement.rotationRad;

    ctx.save();
    ctx.globalAlpha = placement.opacity;
    ctx.translate(px, py);
    ctx.rotate(rot);
    if (placement.flipX) {
      ctx.scale(-1, 1);
    }

    ctx.filter = `brightness(${brightness.toFixed(2)}) contrast(1.03)`;
    ctx.shadowColor = "rgba(36, 34, 31, 0.24)";
    ctx.shadowBlur = Math.max(4, overlayW * 0.06);
    ctx.shadowOffsetY = Math.max(2, overlayW * 0.025);

    ctx.drawImage(
      asset,
      -overlayW * placement.anchorX,
      -overlayH * placement.anchorY,
      overlayW,
      overlayH
    );
    ctx.restore();
  }

  ctx.restore();
}

export function exportCanvasSnapshot(
  canvas: HTMLCanvasElement,
  filename: string
): void {
  const link = document.createElement("a");
  link.download = filename;
  link.href = canvas.toDataURL("image/png");
  link.click();
}
