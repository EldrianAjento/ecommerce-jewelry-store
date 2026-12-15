export type VtoCategory = "earring" | "necklace" | "ring" | "bracelet";
export type VtoMode = "model" | "photo" | "camera";
export type RingFinger = "ring" | "middle" | "index" | "pinky";

export interface NormalizedLandmark {
  x: number;
  y: number;
  z?: number;
  visibility?: number;
}

export interface VtoAssetConfig {
  jewelryType: VtoCategory;
  primaryAssetUrl: string;
  secondaryAssetUrl?: string | null;
  anchorX: number;
  anchorY: number;
  defaultScale: number;
  physicalWidthMm: number;
  rotationOffsetDeg: number;
  offsetXNorm: number;
  offsetYNorm: number;
  bilateralMode?: "pair_mirrored" | "pair_distinct" | "single";
  necklaceDropRatio?: number;
  defaultFinger?: RingFinger;
}

export interface VtoManualAdjustment {
  offsetX: number; // -0.25 .. 0.25 normalized canvas width
  offsetY: number; // -0.25 .. 0.25 normalized canvas height
  scaleMultiplier: number; // 0.55 .. 1.65
  rotationDeg: number; // -45 .. 45
  brightness: number; // 0.8 .. 1.25
  opacity: number; // 0.7 .. 1.0
  selectedFinger: RingFinger;
}

export const DEFAULT_VTO_ADJUSTMENT: VtoManualAdjustment = {
  offsetX: 0,
  offsetY: 0,
  scaleMultiplier: 1,
  rotationDeg: 0,
  brightness: 1,
  opacity: 0.98,
  selectedFinger: "ring",
};

export interface VtoPlacementTransform {
  id: string;
  x: number; // 0..1 normalized canvas coordinate
  y: number; // 0..1 normalized canvas coordinate
  widthNorm: number; // normalized against canvas width
  rotationRad: number;
  flipX?: boolean;
  opacity: number;
  assetUrl: string;
  anchorX: number;
  anchorY: number;
}

export interface VtoTrackingTelemetry {
  mode: VtoMode;
  trackingState:
    | "preset-anchors"
    | "landmarks-detected"
    | "manual-fallback"
    | "loading-model"
    | "camera-denied"
    | "idle";
  label: string;
  hint?: string;
}
