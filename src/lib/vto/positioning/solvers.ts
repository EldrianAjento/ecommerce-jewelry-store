import type {
  NormalizedLandmark,
  RingFinger,
  VtoAssetConfig,
  VtoManualAdjustment,
  VtoPlacementTransform,
} from "@/lib/vto/types";

function dist2D(a: NormalizedLandmark, b: NormalizedLandmark): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function degToRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function applyManualAdjustment(
  base: VtoPlacementTransform,
  manual: VtoManualAdjustment
): VtoPlacementTransform {
  return {
    ...base,
    x: base.x + manual.offsetX,
    y: base.y + manual.offsetY,
    widthNorm: base.widthNorm * manual.scaleMultiplier,
    rotationRad: base.rotationRad + degToRad(manual.rotationDeg),
    opacity: clamp(base.opacity * manual.opacity, 0, 1),
  };
}

/**
 * Computes bilateral earring placements from MediaPipe FaceLandmarker (478 landmarks),
 * applying head-roll alignment and yaw-based far-ear occlusion fading.
 */
export function solveEarringPlacements(
  faceLandmarks: readonly NormalizedLandmark[],
  config: VtoAssetConfig,
  manual: VtoManualAdjustment
): VtoPlacementTransform[] {
  const leftTemple = faceLandmarks[234];
  const rightTemple = faceLandmarks[454];
  const leftLobeRef = faceLandmarks[177] ?? faceLandmarks[132];
  const rightLobeRef = faceLandmarks[401] ?? faceLandmarks[361];
  const leftEye = faceLandmarks[33];
  const rightEye = faceLandmarks[263];
  const noseTip = faceLandmarks[1];

  if (
    !leftTemple ||
    !rightTemple ||
    !leftLobeRef ||
    !rightLobeRef ||
    !leftEye ||
    !rightEye ||
    !noseTip
  ) {
    return [];
  }

  const faceWidth = Math.max(0.06, dist2D(leftTemple, rightTemple));
  const rollRad = Math.atan2(rightEye.y - leftEye.y, rightEye.x - leftEye.x) * 0.35;

  // Estimate head yaw asymmetry (-1 turning left, +1 turning right)
  const faceCenterX = (leftTemple.x + rightTemple.x) / 2;
  const yawNorm = clamp((noseTip.x - faceCenterX) / (faceWidth * 0.5), -1, 1);

  const leftOpacity = yawNorm < -0.58 ? clamp(1 - (Math.abs(yawNorm) - 0.58) * 3, 0, 1) : 1;
  const rightOpacity = yawNorm > 0.58 ? clamp(1 - (yawNorm - 0.58) * 3, 0, 1) : 1;

  const baseWidth = faceWidth * 0.21 * config.defaultScale;

  const leftTransform: VtoPlacementTransform = {
    id: "earring-left",
    x: leftLobeRef.x - faceWidth * 0.045 + config.offsetXNorm,
    y: leftLobeRef.y + faceWidth * 0.03 + config.offsetYNorm,
    widthNorm: baseWidth,
    rotationRad: rollRad + degToRad(config.rotationOffsetDeg),
    flipX: false,
    opacity: leftOpacity,
    assetUrl: config.primaryAssetUrl,
    anchorX: config.anchorX,
    anchorY: config.anchorY,
  };

  if (config.bilateralMode === "single") {
    return [applyManualAdjustment(leftTransform, manual)];
  }

  const rightTransform: VtoPlacementTransform = {
    id: "earring-right",
    x: rightLobeRef.x + faceWidth * 0.045 - config.offsetXNorm,
    y: rightLobeRef.y + faceWidth * 0.03 + config.offsetYNorm,
    widthNorm: baseWidth,
    rotationRad: rollRad - degToRad(config.rotationOffsetDeg),
    flipX: config.bilateralMode !== "pair_distinct",
    opacity: rightOpacity,
    assetUrl:
      config.bilateralMode === "pair_distinct" && config.secondaryAssetUrl
        ? config.secondaryAssetUrl
        : config.primaryAssetUrl,
    anchorX: config.anchorX,
    anchorY: config.anchorY,
  };

  return [
    applyManualAdjustment(leftTransform, manual),
    applyManualAdjustment(rightTransform, manual),
  ].filter((t) => t.opacity > 0.05);
}

/**
 * Computes necklace collarbone drape placement using PoseLandmarker shoulders (11, 12)
 * paired with FaceLandmarker chin (152) or Pose facial anchors when available.
 */
export function solveNecklacePlacement(
  params: {
    poseLandmarks?: readonly NormalizedLandmark[];
    faceLandmarks?: readonly NormalizedLandmark[];
  },
  config: VtoAssetConfig,
  manual: VtoManualAdjustment
): VtoPlacementTransform[] {
  const { poseLandmarks, faceLandmarks } = params;
  const leftShoulder = poseLandmarks?.[11];
  const rightShoulder = poseLandmarks?.[12];
  const chin = faceLandmarks?.[152];
  const leftTemple = faceLandmarks?.[234];
  const rightTemple = faceLandmarks?.[454];

  let neckX: number;
  let neckY: number;
  let widthNorm: number;
  let rotationRad = 0;

  if (leftShoulder && rightShoulder) {
    const shoulderMidX = (leftShoulder.x + rightShoulder.x) / 2;
    const shoulderMidY = (leftShoulder.y + rightShoulder.y) / 2;
    const shoulderWidth = Math.max(0.14, dist2D(leftShoulder, rightShoulder));
    const dropRatio = config.necklaceDropRatio ?? 0.85;

    neckX = chin ? chin.x * 0.45 + shoulderMidX * 0.55 : shoulderMidX;
    neckY = chin
      ? chin.y + (shoulderMidY - chin.y) * dropRatio
      : shoulderMidY - shoulderWidth * 0.08;
    widthNorm = shoulderWidth * 0.54 * config.defaultScale;
    rotationRad =
      Math.atan2(
        rightShoulder.y - leftShoulder.y,
        rightShoulder.x - leftShoulder.x
      ) * 0.45;
  } else if (chin && leftTemple && rightTemple) {
    // Portrait close-up fallback when shoulders are outside camera frame
    const faceWidth = Math.max(0.08, dist2D(leftTemple, rightTemple));
    neckX = chin.x;
    neckY = chin.y + faceWidth * 0.42 * (config.necklaceDropRatio ?? 0.85);
    widthNorm = faceWidth * 1.15 * config.defaultScale;
    rotationRad =
      Math.atan2(rightTemple.y - leftTemple.y, rightTemple.x - leftTemple.x) *
      0.35;
  } else {
    return [];
  }

  return [
    applyManualAdjustment(
      {
        id: "necklace-primary",
        x: neckX + config.offsetXNorm,
        y: neckY + config.offsetYNorm,
        widthNorm,
        rotationRad: rotationRad + degToRad(config.rotationOffsetDeg),
        opacity: 1,
        assetUrl: config.primaryAssetUrl,
        anchorX: config.anchorX,
        anchorY: config.anchorY,
      },
      manual
    ),
  ];
}

const FINGER_INDICES: Record<
  RingFinger,
  { mcp: number; pip: number; adjacentMcp: number; widthRatio: number }
> = {
  index: { mcp: 5, pip: 6, adjacentMcp: 9, widthRatio: 0.84 },
  middle: { mcp: 9, pip: 10, adjacentMcp: 13, widthRatio: 0.86 },
  ring: { mcp: 13, pip: 14, adjacentMcp: 9, widthRatio: 0.82 },
  pinky: { mcp: 17, pip: 18, adjacentMcp: 13, widthRatio: 0.74 },
};

/**
 * Computes ring placement along the selected finger's proximal phalanx (MCP -> PIP)
 * using MediaPipe HandLandmarker (21 landmarks).
 */
export function solveRingPlacement(
  handLandmarks: readonly NormalizedLandmark[],
  config: VtoAssetConfig,
  manual: VtoManualAdjustment
): VtoPlacementTransform[] {
  const finger = manual.selectedFinger ?? config.defaultFinger ?? "ring";
  const indices = FINGER_INDICES[finger];
  const mcp = handLandmarks[indices.mcp];
  const pip = handLandmarks[indices.pip];
  const adjMcp = handLandmarks[indices.adjacentMcp];

  if (!mcp || !pip || !adjMcp) return [];

  const seatRatio = 0.44;
  const x = mcp.x + (pip.x - mcp.x) * seatRatio;
  const y = mcp.y + (pip.y - mcp.y) * seatRatio;
  const fingerAxisAngle = Math.atan2(pip.y - mcp.y, pip.x - mcp.x);
  const rotationRad = fingerAxisAngle + Math.PI / 2;

  const knuckleGap = Math.max(0.02, dist2D(mcp, adjMcp));
  const widthNorm = knuckleGap * indices.widthRatio * 1.18 * config.defaultScale;

  return [
    applyManualAdjustment(
      {
        id: `ring-${finger}`,
        x: x + config.offsetXNorm,
        y: y + config.offsetYNorm,
        widthNorm,
        rotationRad: rotationRad + degToRad(config.rotationOffsetDeg),
        opacity: 1,
        assetUrl: config.primaryAssetUrl,
        anchorX: config.anchorX,
        anchorY: config.anchorY,
      },
      manual
    ),
  ];
}

/**
 * Computes bracelet placement across the wrist using HandLandmarker wrist (0)
 * and palm width (5 <-> 17) for anatomical wrist-diameter scaling.
 */
export function solveBraceletPlacement(
  handLandmarks: readonly NormalizedLandmark[],
  config: VtoAssetConfig,
  manual: VtoManualAdjustment
): VtoPlacementTransform[] {
  const wrist = handLandmarks[0];
  const indexMcp = handLandmarks[5];
  const middleMcp = handLandmarks[9];
  const pinkyMcp = handLandmarks[17];

  if (!wrist || !indexMcp || !middleMcp || !pinkyMcp) return [];

  const palmWidth = Math.max(0.04, dist2D(indexMcp, pinkyMcp));
  const palmLen = Math.max(0.04, dist2D(wrist, middleMcp));
  const dirX = (wrist.x - middleMcp.x) / palmLen;
  const dirY = (wrist.y - middleMcp.y) / palmLen;

  // Shift slightly toward forearm away from hand palm
  const x = wrist.x + dirX * palmLen * 0.22;
  const y = wrist.y + dirY * palmLen * 0.22;

  const forearmAngle = Math.atan2(middleMcp.y - wrist.y, middleMcp.x - wrist.x);
  const rotationRad = forearmAngle + Math.PI / 2;
  const widthNorm = palmWidth * 1.08 * config.defaultScale;

  return [
    applyManualAdjustment(
      {
        id: "bracelet-primary",
        x: x + config.offsetXNorm,
        y: y + config.offsetYNorm,
        widthNorm,
        rotationRad: rotationRad + degToRad(config.rotationOffsetDeg),
        opacity: 1,
        assetUrl: config.primaryAssetUrl,
        anchorX: config.anchorX,
        anchorY: config.anchorY,
      },
      manual
    ),
  ];
}

/**
 * Resolves instant studio-calibrated placements from verified preset model anchors (Mode 1).
 */
export function solvePresetModelPlacements(
  anchors: Record<string, unknown>,
  config: VtoAssetConfig,
  manual: VtoManualAdjustment
): VtoPlacementTransform[] {
  if (config.jewelryType === "earring") {
    const left = anchors.leftEar as { x: number; y: number } | undefined;
    const right = anchors.rightEar as { x: number; y: number } | undefined;
    const faceWidth = Number(anchors.faceWidth ?? 0.32);
    const widthNorm = faceWidth * 0.21 * config.defaultScale;

    const list: VtoPlacementTransform[] = [];
    if (left) {
      list.push(
        applyManualAdjustment(
          {
            id: "preset-earring-left",
            x: left.x + config.offsetXNorm,
            y: left.y + config.offsetYNorm,
            widthNorm,
            rotationRad: degToRad(config.rotationOffsetDeg),
            flipX: false,
            opacity: 1,
            assetUrl: config.primaryAssetUrl,
            anchorX: config.anchorX,
            anchorY: config.anchorY,
          },
          manual
        )
      );
    }
    if (right && config.bilateralMode !== "single") {
      list.push(
        applyManualAdjustment(
          {
            id: "preset-earring-right",
            x: right.x - config.offsetXNorm,
            y: right.y + config.offsetYNorm,
            widthNorm,
            rotationRad: -degToRad(config.rotationOffsetDeg),
            flipX: config.bilateralMode !== "pair_distinct",
            opacity: 1,
            assetUrl:
              config.bilateralMode === "pair_distinct" && config.secondaryAssetUrl
                ? config.secondaryAssetUrl
                : config.primaryAssetUrl,
            anchorX: config.anchorX,
            anchorY: config.anchorY,
          },
          manual
        )
      );
    }
    return list;
  }

  if (config.jewelryType === "necklace") {
    const neck = anchors.neckCenter as { x: number; y: number } | undefined;
    const shoulderWidth = Number(anchors.shoulderWidth ?? 0.46);
    if (!neck) return [];
    return [
      applyManualAdjustment(
        {
          id: "preset-necklace",
          x: neck.x + config.offsetXNorm,
          y: neck.y + config.offsetYNorm,
          widthNorm: shoulderWidth * 0.66 * config.defaultScale,
          rotationRad: degToRad(config.rotationOffsetDeg),
          opacity: 1,
          assetUrl: config.primaryAssetUrl,
          anchorX: config.anchorX,
          anchorY: config.anchorY,
        },
        manual
      ),
    ];
  }

  if (config.jewelryType === "ring") {
    const finger = manual.selectedFinger ?? config.defaultFinger ?? "ring";
    const slot = (anchors[finger] ?? anchors.ring) as
      | { x: number; y: number; angleDeg?: number; width?: number }
      | undefined;
    if (!slot) return [];
    return [
      applyManualAdjustment(
        {
          id: `preset-ring-${finger}`,
          x: slot.x + config.offsetXNorm,
          y: slot.y + config.offsetYNorm,
          widthNorm: Number(slot.width ?? 0.085) * config.defaultScale,
          rotationRad: degToRad((slot.angleDeg ?? 0) + config.rotationOffsetDeg),
          opacity: 1,
          assetUrl: config.primaryAssetUrl,
          anchorX: config.anchorX,
          anchorY: config.anchorY,
        },
        manual
      ),
    ];
  }

  if (config.jewelryType === "bracelet") {
    const wrist = anchors.wrist as
      | { x: number; y: number; angleDeg?: number; width?: number }
      | undefined;
    if (!wrist) return [];
    return [
      applyManualAdjustment(
        {
          id: "preset-bracelet",
          x: wrist.x + config.offsetXNorm,
          y: wrist.y + config.offsetYNorm,
          widthNorm: Number(wrist.width ?? 0.24) * config.defaultScale,
          rotationRad: degToRad((wrist.angleDeg ?? 0) + config.rotationOffsetDeg),
          opacity: 1,
          assetUrl: config.primaryAssetUrl,
          anchorX: config.anchorX,
          anchorY: config.anchorY,
        },
        manual
      ),
    ];
  }

  return [];
}

/**
 * Honest manual fallback transform when MediaPipe cannot detect landmarks on a photo.
 */
export function buildManualFallbackPlacement(
  config: VtoAssetConfig,
  manual: VtoManualAdjustment
): VtoPlacementTransform {
  const defaultWidthByType = {
    earring: 0.14,
    necklace: 0.34,
    ring: 0.12,
    bracelet: 0.24,
  } as const;

  return applyManualAdjustment(
    {
      id: "manual-fallback",
      x: 0.5 + config.offsetXNorm,
      y: 0.5 + config.offsetYNorm,
      widthNorm: defaultWidthByType[config.jewelryType] * config.defaultScale,
      rotationRad: degToRad(config.rotationOffsetDeg),
      opacity: 1,
      assetUrl: config.primaryAssetUrl,
      anchorX: config.anchorX,
      anchorY: config.anchorY,
    },
    manual
  );
}
