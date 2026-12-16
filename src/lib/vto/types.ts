export type VtoCategory = "earring" | "necklace" | "ring" | "bracelet";
export type VtoMode = "model" | "photo" | "camera";
export type RingFinger = "ring" | "middle" | "index" | "pinky";
export type EarringStyle = "stud" | "hoop" | "drop";
export type VtoFitMode = "contain" | "cover";
export type VtoMaterialType =
  | "yellow-gold"
  | "champagne-gold"
  | "rose-gold"
  | "platinum"
  | "pearl-gold";

export interface NormalizedLandmark {
  x: number;
  y: number;
  z?: number;
  visibility?: number;
}

export interface RgbColor {
  r: number;
  g: number;
  b: number;
}

export interface SceneLightingEstimate {
  /** Normalized ambient scene brightness (0.25 .. 1.0, studio neutral ~0.68) */
  ambientLuminance: number;
  /** Adaptive exposure multiplier applied to jewelry (0.78 .. 1.18) */
  exposureMultiplier: number;
  /** Dominant key-light X direction in image space (-1 left .. +1 right) */
  keyLightX: number;
  /** Dominant key-light Y direction in image space (-1 top .. +1 bottom) */
  keyLightY: number;
  /** Warm (+1) vs cool (-1) ambient color temperature shift */
  warmth: number;
  /** Scene micro-contrast multiplier (0.92 .. 1.12) */
  contrast: number;
  /** Sampled local skin color beneath the piece for authentic warm contact shadows & metal bounce */
  skinRgb: RgbColor;
}

export const DEFAULT_SCENE_LIGHTING: SceneLightingEstimate = {
  ambientLuminance: 0.68,
  exposureMultiplier: 1.0,
  keyLightX: -0.35,
  keyLightY: -0.78,
  warmth: 0.08,
  contrast: 1.03,
  skinRgb: { r: 204, g: 164, b: 138 },
};

export interface SkinOcclusionProfile {
  /** Left skin edge in local jewelry X coordinates (-0.5 .. -0.28 of overlayW) */
  leftEdgeNorm: number;
  /** Right skin edge in local jewelry X coordinates (+0.28 .. +0.5 of overlayW) */
  rightEdgeNorm: number;
  /** True when a clear skin-to-background silhouette transition was detected */
  hasSkinBounds: boolean;
  /** Smooth fade fraction along top ends of necklace chains wrapping behind the neck */
  neckEdgeFadeTop: number;
}

export const DEFAULT_SKIN_OCCLUSION: SkinOcclusionProfile = {
  leftEdgeNorm: -0.48,
  rightEdgeNorm: 0.48,
  hasSkinBounds: false,
  neckEdgeFadeTop: 0.22,
};

export interface VtoAssetConfig {
  productId?: string;
  jewelryType: VtoCategory;
  materialType?: VtoMaterialType;
  primaryAssetUrl: string;
  secondaryAssetUrl?: string | null;
  anchorX: number;
  anchorY: number;
  referenceWidthPx?: number;
  referenceHeightPx?: number;
  defaultScale: number;
  physicalWidthMm: number;
  /** Exact real-world drop length or outer diameter in mm (authoritative for earrings) */
  physicalHeightMm?: number;
  rotationOffsetDeg: number;
  offsetXNorm: number;
  offsetYNorm: number;
  bilateralMode?: "pair_mirrored" | "pair_distinct" | "single";
  earringStyle?: EarringStyle;
  necklaceDropRatio?: number;
  defaultFinger?: RingFinger;
  wrapShading?: boolean;
  /** Default cylindrical perspective arch (-0.35 .. +0.35); bends bands around wrist/finger contour */
  archFactor?: number;
  /** Cylindrical foreshortening & wrap-occlusion intensity (0 .. 1) */
  wrapStrength?: number;
  /** Horizontal center fraction kept rigid (e.g. 0.26 for solitaire diamond head on curved shank) */
  centerRigidSpan?: number;
  /** Enables localized soft elevation shadow under proud settings (solitaire diamond, pearl drop) */
  raisedSetting?: boolean;
}

export interface VtoManualAdjustment {
  offsetX: number; // -0.25 .. 0.25 normalized image width
  offsetY: number; // -0.25 .. 0.25 normalized image height
  scaleMultiplier: number; // 0.55 .. 1.65
  rotationDeg: number; // -45 .. 45
  brightness: number; // 0.8 .. 1.25
  opacity: number; // 0.7 .. 1.0
  selectedFinger: RingFinger;
  autoLighting?: boolean;
}

export const DEFAULT_VTO_ADJUSTMENT: VtoManualAdjustment = {
  offsetX: 0,
  offsetY: 0,
  scaleMultiplier: 1,
  rotationDeg: 0,
  brightness: 1,
  opacity: 0.99,
  selectedFinger: "ring",
  autoLighting: true,
};

export interface VtoPlacementTransform {
  id: string;
  jewelryType?: VtoCategory;
  materialType?: VtoMaterialType;
  earringStyle?: EarringStyle;
  x: number; // 0..1 normalized source-frame X
  y: number; // 0..1 normalized source-frame Y
  widthNorm: number; // normalized against source-frame width
  rotationRad: number;
  flipX?: boolean;
  scaleX?: number;
  scaleY?: number;
  opacity: number;
  assetUrl: string;
  anchorX: number;
  anchorY: number;
  wrapShading?: boolean;
  archFactor?: number;
  wrapStrength?: number;
  centerRigidSpan?: number;
  raisedSetting?: boolean;
  pitchRad?: number;
  yawRad?: number;
  zDepth?: number;
}

export interface VtoTrackingTelemetry {
  mode: VtoMode;
  trackingState:
    | "preset-anchors"
    | "landmarks-detected"
    | "coasting"
    | "manual-fallback"
    | "loading-model"
    | "camera-denied"
    | "idle";
  label: string;
  hint?: string;
}

export interface CachedPhotoLandmarks {
  face?: readonly NormalizedLandmark[];
  pose?: readonly NormalizedLandmark[];
  hands?: readonly (readonly NormalizedLandmark[])[];
  handedness?: readonly string[];
  hasAttemptedFace?: boolean;
  hasAttemptedPose?: boolean;
  hasAttemptedHand?: boolean;
}
