import type {
  NormalizedLandmark,
  RingFinger,
  VtoAssetConfig,
  VtoManualAdjustment,
  VtoPlacementTransform,
} from "@/lib/vto/types";

/**
 * Aspect-corrected Euclidean distance in isotropic space where Y spans [0..1]
 * and X spans [0..frameAspect]. Prevents 16:9 / 9:16 webcam scale distortion.
 */
function distIso(
  a: NormalizedLandmark,
  b: NormalizedLandmark,
  frameAspect: number
): number {
  const dx = (a.x - b.x) * frameAspect;
  const dy = a.y - b.y;
  return Math.hypot(dx, dy);
}

/**
 * Aspect-corrected orientation angle (radians) from `a` to `b` in isotropic pixel space.
 */
function angleIso(
  a: NormalizedLandmark,
  b: NormalizedLandmark,
  frameAspect: number
): number {
  return Math.atan2(b.y - a.y, (b.x - a.x) * frameAspect);
}

/**
 * Converts an isotropic length (measured in units of image height) into a
 * normalized width relative to image width (`overlayW = widthNorm * drawW`).
 */
function isoToWidthNorm(isoLen: number, frameAspect: number): number {
  return isoLen / Math.max(0.25, frameAspect);
}

function degToRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

function safeFrameAspect(frameAspect: number): number {
  return Number.isFinite(frameAspect) && frameAspect > 0
    ? Math.max(0.25, frameAspect)
    : 1;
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
 * Computes true-to-size earring rendered width in mm, prioritizing explicit
 * physicalHeightMm (drop length / outer hoop diameter) + reference asset aspect ratio
 * so a 15 mm huggie hoop renders at exactly 15 mm tall and a 28 mm drop at 28 mm tall.
 */
function resolveTrueEarringWidthMm(config: VtoAssetConfig): number {
  if (
    config.physicalHeightMm &&
    config.physicalHeightMm > 0 &&
    config.referenceWidthPx &&
    config.referenceHeightPx &&
    config.referenceHeightPx > 0
  ) {
    return (
      config.physicalHeightMm *
      (config.referenceWidthPx / config.referenceHeightPx)
    );
  }
  return config.physicalWidthMm || 8.5;
}

/**
 * EARRINGS SOLVER
 * Computes independent left/right earlobe piercing placements from MediaPipe
 * FaceLandmarker (478 landmarks), using true-to-size millimeter calibration
 * combining inter-pupillary distance (~63 mm) + bizygomatic face width (~135 mm),
 * style-aware head-roll damping, real 3D yaw occlusion, and near/far perspective scaling.
 */
export function solveEarringPlacements(
  faceLandmarks: readonly NormalizedLandmark[],
  config: VtoAssetConfig,
  manual: VtoManualAdjustment,
  frameAspect = 1
): VtoPlacementTransform[] {
  const safeAspect = safeFrameAspect(frameAspect);
  const leftTragion = faceLandmarks[234];
  const rightTragion = faceLandmarks[454];
  const leftMidEar = faceLandmarks[93] ?? leftTragion;
  const rightMidEar = faceLandmarks[323] ?? rightTragion;
  const leftLobe = faceLandmarks[132] ?? faceLandmarks[177] ?? leftTragion;
  const rightLobe = faceLandmarks[361] ?? faceLandmarks[401] ?? rightTragion;
  const leftEyeOuter = faceLandmarks[33];
  const leftEyeInner = faceLandmarks[133];
  const rightEyeOuter = faceLandmarks[263];
  const rightEyeInner = faceLandmarks[362];
  const leftIris = faceLandmarks[468];
  const rightIris = faceLandmarks[473];
  const noseTip = faceLandmarks[1];

  if (
    !leftTragion ||
    !rightTragion ||
    !leftMidEar ||
    !rightMidEar ||
    !leftLobe ||
    !rightLobe ||
    !leftEyeOuter ||
    !rightEyeOuter ||
    !noseTip
  ) {
    return [];
  }

  const faceWidthIso = Math.max(
    0.06,
    distIso(leftTragion, rightTragion, safeAspect)
  );

  // Dual anatomical mm calibration: IPD (~63 mm, highly invariant) + bizygomatic width (~135 mm)
  const leftPupil: NormalizedLandmark =
    leftIris ??
    (leftEyeInner
      ? {
          x: (leftEyeOuter.x + leftEyeInner.x) * 0.5,
          y: (leftEyeOuter.y + leftEyeInner.y) * 0.5,
        }
      : leftEyeOuter);
  const rightPupil: NormalizedLandmark =
    rightIris ??
    (rightEyeInner
      ? {
          x: (rightEyeOuter.x + rightEyeInner.x) * 0.5,
          y: (rightEyeOuter.y + rightEyeInner.y) * 0.5,
        }
      : rightEyeOuter);

  const ipdIso = distIso(leftPupil, rightPupil, safeAspect);
  const isoPerMmFromFace = faceWidthIso / 135;
  const isoPerMmFromIpd = ipdIso > 0.025 ? ipdIso / 63 : isoPerMmFromFace;
  // Guard against degenerate IPD when synthetic/partial landmarks lack inner eye / iris points
  const ipdRatio = ipdIso / Math.max(0.01, faceWidthIso);
  const useIpdBlend = ipdRatio >= 0.34 && ipdRatio <= 0.58;
  const isoPerMm = useIpdBlend
    ? isoPerMmFromIpd * 0.55 + isoPerMmFromFace * 0.45
    : isoPerMmFromFace;

  // True head roll in isotropic screen space; dangling drops resist roll via gravity
  const headRollRad = angleIso(leftEyeOuter, rightEyeOuter, safeAspect);
  const rollDamping =
    config.earringStyle === "stud"
      ? 0.9
      : config.earringStyle === "hoop"
        ? 0.72
        : 0.38;
  const earringRollRad = headRollRad * rollDamping;

  // Compute unit face horizontal & vertical basis vectors in isotropic space
  const faceAngle = angleIso(leftTragion, rightTragion, safeAspect);
  const axisX = Math.cos(faceAngle);
  const axisY = Math.sin(faceAngle);
  const downX = -axisY;
  const downY = axisX;

  // Estimate head yaw (-1 turning viewer-left, +1 turning viewer-right) combining 2D nose asymmetry & 3D z depth
  const faceCenterX = (leftTragion.x + rightTragion.x) / 2;
  const rawSpanX = Math.max(0.04, Math.abs(rightTragion.x - leftTragion.x));
  const yaw2D = clamp((noseTip.x - faceCenterX) / (rawSpanX * 0.5), -1, 1);
  const zDelta =
    leftTragion.z !== undefined && rightTragion.z !== undefined
      ? clamp((rightTragion.z - leftTragion.z) / Math.max(0.05, rawSpanX), -1, 1)
      : 0;
  const yawNorm = clamp(yaw2D * 0.78 + zDelta * 0.22, -1, 1);

  // Smooth far-ear occlusion fade when turning head
  const leftOpacity =
    yawNorm < -0.45 ? clamp(1 - (Math.abs(yawNorm) - 0.45) * 3.1, 0, 1) : 1;
  const rightOpacity =
    yawNorm > 0.45 ? clamp(1 - (yawNorm - 0.45) * 3.1, 0, 1) : 1;

  // Subtle depth perspective & horizontal profile foreshortening
  const leftScalePersp = 1 + clamp(yawNorm, -0.5, 0.5) * 0.1;
  const rightScalePersp = 1 - clamp(yawNorm, -0.5, 0.5) * 0.1;
  const leftForeshortenX =
    yawNorm < -0.25 ? clamp(1 - (Math.abs(yawNorm) - 0.25) * 0.42, 0.72, 1) : 1;
  const rightForeshortenX =
    yawNorm > 0.25 ? clamp(1 - (yawNorm - 0.25) * 0.42, 0.72, 1) : 1;

  // True-to-size physical millimeter width derived from actual drop length / hoop diameter
  const trueWidthMm = clamp(resolveTrueEarringWidthMm(config), 3.5, 28);
  const baseWidthIso = trueWidthMm * isoPerMm * config.defaultScale;
  const baseWidth = isoToWidthNorm(baseWidthIso, safeAspect);

  // Anchor squarely on the fleshy earlobe piercing (between mid-ear 93/323 and lower lobe 132/361)
  const outwardIso = faceWidthIso * 0.012;
  const dropIso = faceWidthIso * 0.012;

  const leftBaseX = leftTragion.x * 0.56 + leftLobe.x * 0.44;
  const leftBaseY = leftMidEar.y * 0.42 + leftLobe.y * 0.58;
  const leftX =
    leftBaseX +
    (-axisX * outwardIso + downX * dropIso) / safeAspect +
    config.offsetXNorm;
  const leftY =
    leftBaseY + (-axisY * outwardIso + downY * dropIso) + config.offsetYNorm;

  const leftTransform: VtoPlacementTransform = {
    id: "earring-left",
    jewelryType: "earring",
    materialType: config.materialType,
    earringStyle: config.earringStyle ?? "drop",
    x: leftX,
    y: leftY,
    widthNorm: baseWidth * leftScalePersp,
    rotationRad: earringRollRad + degToRad(config.rotationOffsetDeg),
    flipX: false,
    scaleX: leftForeshortenX,
    scaleY: 1,
    opacity: leftOpacity,
    assetUrl: config.primaryAssetUrl,
    anchorX: config.anchorX,
    anchorY: config.anchorY,
    yawRad: yawNorm * 0.9,
    zDepth: leftTragion.z ?? 0,
  };

  if (config.bilateralMode === "single") {
    return leftOpacity > 0.05
      ? [applyManualAdjustment(leftTransform, manual)]
      : [];
  }

  const rightBaseX = rightTragion.x * 0.56 + rightLobe.x * 0.44;
  const rightBaseY = rightMidEar.y * 0.42 + rightLobe.y * 0.58;
  const rightX =
    rightBaseX +
    (axisX * outwardIso + downX * dropIso) / safeAspect -
    config.offsetXNorm;
  const rightY =
    rightBaseY + (axisY * outwardIso + downY * dropIso) + config.offsetYNorm;

  const rightTransform: VtoPlacementTransform = {
    id: "earring-right",
    jewelryType: "earring",
    materialType: config.materialType,
    earringStyle: config.earringStyle ?? "drop",
    x: rightX,
    y: rightY,
    widthNorm: baseWidth * rightScalePersp,
    rotationRad: earringRollRad - degToRad(config.rotationOffsetDeg),
    flipX: config.bilateralMode !== "pair_distinct",
    scaleX: rightForeshortenX,
    scaleY: 1,
    opacity: rightOpacity,
    assetUrl:
      config.bilateralMode === "pair_distinct" && config.secondaryAssetUrl
        ? config.secondaryAssetUrl
        : config.primaryAssetUrl,
    anchorX: config.anchorX,
    anchorY: config.anchorY,
    yawRad: yawNorm * 0.9,
    zDepth: rightTragion.z ?? 0,
  };

  return [
    applyManualAdjustment(leftTransform, manual),
    applyManualAdjustment(rightTransform, manual),
  ].filter((t) => t.opacity > 0.05);
}

/**
 * NECKLACE SOLVER
 * Positions U-draped chains and pendants around the neck and collarbones using
 * PoseLandmarker shoulders (11, 12) + FaceLandmarker chin (152) and jaw/temples,
 * keeping the pendant centered on the chest and chain ends hugging the neck sides.
 */
export function solveNecklacePlacement(
  params: {
    poseLandmarks?: readonly NormalizedLandmark[];
    faceLandmarks?: readonly NormalizedLandmark[];
  },
  config: VtoAssetConfig,
  manual: VtoManualAdjustment,
  frameAspect = 1
): VtoPlacementTransform[] {
  const safeAspect = safeFrameAspect(frameAspect);
  const { poseLandmarks, faceLandmarks } = params;

  const leftShoulder = poseLandmarks?.[11];
  const rightShoulder = poseLandmarks?.[12];
  const shouldersReliable =
    Boolean(leftShoulder && rightShoulder) &&
    (leftShoulder?.visibility ?? 1) > 0.35 &&
    (rightShoulder?.visibility ?? 1) > 0.35;

  const chin = faceLandmarks?.[152];
  const forehead = faceLandmarks?.[10];
  const leftTemple = faceLandmarks?.[234];
  const rightTemple = faceLandmarks?.[454];
  const leftJaw = faceLandmarks?.[172];
  const rightJaw = faceLandmarks?.[397];

  const hasFace = Boolean(chin && leftTemple && rightTemple);
  const faceWidthIso = hasFace
    ? Math.max(0.06, distIso(leftTemple!, rightTemple!, safeAspect))
    : 0;
  const faceHeightIso =
    chin && forehead ? Math.max(0.08, distIso(forehead, chin, safeAspect)) : faceWidthIso * 1.25;
  const jawWidthIso =
    leftJaw && rightJaw
      ? Math.max(0.04, distIso(leftJaw, rightJaw, safeAspect))
      : faceWidthIso * 0.78;

  // necklaceDropRatio scales length: ~0.45 choker, ~0.62–0.70 princess (16"), ~0.82 matinee (18"+)
  const dropRatio = clamp(config.necklaceDropRatio ?? 0.65, 0.35, 1.05);

  let neckX: number;
  let neckTopY: number;
  let chainWidthIso: number;
  let rotationRad = 0;

  if (shouldersReliable && leftShoulder && rightShoulder) {
    const shoulderMidX = (leftShoulder.x + rightShoulder.x) / 2;
    const shoulderMidY = (leftShoulder.y + rightShoulder.y) / 2;
    const shoulderWidthIso = Math.max(
      0.14,
      distIso(leftShoulder, rightShoulder, safeAspect)
    );

    // Shoulder line angle in isotropic space (handles both Pose left/right ordering cleanly)
    const leftMost =
      leftShoulder.x <= rightShoulder.x ? leftShoulder : rightShoulder;
    const rightMost =
      leftShoulder.x <= rightShoulder.x ? rightShoulder : leftShoulder;
    const shoulderTilt = clamp(
      angleIso(leftMost, rightMost, safeAspect),
      -0.35,
      0.35
    );

    if (hasFace && chin) {
      const chinToShoulderY = Math.max(
        faceHeightIso * 0.32,
        shoulderMidY - chin.y
      );
      // Anchor top of U-chain around mid-upper neck so sides wrap cleanly behind neck
      // and pendant hangs naturally at the collarbone / upper chest
      neckX = chin.x * 0.56 + shoulderMidX * 0.44;
      neckTopY = chin.y + chinToShoulderY * (0.14 + (dropRatio - 0.65) * 0.28);

      // Blend shoulder-derived neck width with jaw/face width for stable proportions
      const fromShoulder = shoulderWidthIso * 0.41;
      const fromFace = Math.max(jawWidthIso * 1.05, faceWidthIso * 0.86);
      chainWidthIso = fromShoulder * 0.55 + fromFace * 0.45;
      rotationRad = shoulderTilt * 0.55;
    } else {
      neckX = shoulderMidX;
      neckTopY = shoulderMidY - shoulderWidthIso * 0.2;
      chainWidthIso = shoulderWidthIso * 0.42;
      rotationRad = shoulderTilt * 0.55;
    }
  } else if (hasFace && chin && leftTemple && rightTemple) {
    // Portrait close-up fallback when shoulders lie below camera frame
    neckX = chin.x;
    neckTopY =
      chin.y + faceHeightIso * (0.09 + (dropRatio - 0.65) * 0.22);
    chainWidthIso = Math.max(jawWidthIso * 1.06, faceWidthIso * 0.88);
    rotationRad = clamp(
      angleIso(leftTemple, rightTemple, safeAspect) * 0.35,
      -0.3,
      0.3
    );
  } else {
    return [];
  }

  // Allow longer necklaces to drape slightly deeper vertically while preserving neck wrap width
  const drapeStretchY = clamp(0.88 + (dropRatio - 0.5) * 0.38, 0.82, 1.18);
  const widthNorm =
    isoToWidthNorm(chainWidthIso, safeAspect) * config.defaultScale;

  return [
    applyManualAdjustment(
      {
        id: "necklace-primary",
        jewelryType: "necklace",
        materialType: config.materialType,
        x: neckX + config.offsetXNorm,
        y: neckTopY + config.offsetYNorm,
        widthNorm,
        rotationRad: rotationRad + degToRad(config.rotationOffsetDeg),
        scaleX: 1,
        scaleY: drapeStretchY,
        opacity: 1,
        assetUrl: config.primaryAssetUrl,
        anchorX: config.anchorX,
        anchorY: config.anchorY,
        raisedSetting: config.raisedSetting ?? true,
      },
      manual
    ),
  ];
}

const FINGER_SPECS: Record<
  RingFinger,
  {
    mcp: number;
    pip: number;
    adjA: number;
    adjB?: number;
    knuckleToFingerRatio: number;
    phalanxMinRatio: number;
    phalanxMaxRatio: number;
  }
> = {
  index: {
    mcp: 5,
    pip: 6,
    adjA: 9,
    knuckleToFingerRatio: 0.78,
    phalanxMinRatio: 0.38,
    phalanxMaxRatio: 0.6,
  },
  middle: {
    mcp: 9,
    pip: 10,
    adjA: 5,
    adjB: 13,
    knuckleToFingerRatio: 0.8,
    phalanxMinRatio: 0.36,
    phalanxMaxRatio: 0.58,
  },
  ring: {
    mcp: 13,
    pip: 14,
    adjA: 9,
    adjB: 17,
    knuckleToFingerRatio: 0.77,
    phalanxMinRatio: 0.36,
    phalanxMaxRatio: 0.58,
  },
  pinky: {
    mcp: 17,
    pip: 18,
    adjA: 13,
    knuckleToFingerRatio: 0.7,
    phalanxMinRatio: 0.38,
    phalanxMaxRatio: 0.62,
  },
};

/**
 * RING SOLVER
 * Fits horizontal front-worn ring bands snugly around the selected finger's
 * proximal phalanx (MCP -> PIP) on either left or right hand, using aspect-corrected
 * orientation and bounded anatomical finger-width scaling so fingers spreading wide
 * never over-inflate the ring.
 */
export function solveRingPlacement(
  handLandmarks: readonly NormalizedLandmark[],
  config: VtoAssetConfig,
  manual: VtoManualAdjustment,
  frameAspect = 1
): VtoPlacementTransform[] {
  const safeAspect = safeFrameAspect(frameAspect);
  const finger = manual.selectedFinger ?? config.defaultFinger ?? "ring";
  const spec = FINGER_SPECS[finger];
  const mcp = handLandmarks[spec.mcp];
  const pip = handLandmarks[spec.pip];
  const adjA = handLandmarks[spec.adjA];
  const adjB = spec.adjB !== undefined ? handLandmarks[spec.adjB] : undefined;

  if (!mcp || !pip || !adjA) return [];

  // Seat ring comfortably at 40% from base knuckle (MCP) toward middle joint (PIP)
  const seatRatio = 0.4;
  const x = mcp.x + (pip.x - mcp.x) * seatRatio;
  const y = mcp.y + (pip.y - mcp.y) * seatRatio;

  // Compute exact isotropic finger direction so band wraps perpendicular at any hand rotation
  const fingerAxisAngle = angleIso(mcp, pip, safeAspect);
  const rotationRad = fingerAxisAngle + Math.PI / 2;

  // Estimate anatomical finger width from neighbor knuckle spacing, bounded by phalanx length
  const phalanxLenIso = Math.max(0.02, distIso(mcp, pip, safeAspect));
  const gapA = distIso(mcp, adjA, safeAspect);
  const gapIso = adjB ? (gapA + distIso(mcp, adjB, safeAspect)) / 2 : gapA;
  const rawFingerWidthIso = gapIso * spec.knuckleToFingerRatio;
  const fingerWidthIso = clamp(
    rawFingerWidthIso,
    phalanxLenIso * spec.phalanxMinRatio,
    phalanxLenIso * spec.phalanxMaxRatio
  );

  // Estimate 3D finger pitch from MediaPipe Z depth to modulate cylindrical band curvature dynamically
  const fingerDz = (pip.z ?? 0) - (mcp.z ?? 0);
  const pitchRad = clamp(
    Math.atan2(-fingerDz, Math.max(0.03, phalanxLenIso)),
    -0.55,
    0.55
  );
  const baseArch = config.archFactor ?? 0.085;
  const dynamicArch = clamp(baseArch + Math.sin(pitchRad) * 0.12, -0.18, 0.22);

  // Add subtle 8% metal-band wrap thickness past finger skin edges
  const ringWidthNorm =
    isoToWidthNorm(fingerWidthIso * 1.08, safeAspect) * config.defaultScale;

  return [
    applyManualAdjustment(
      {
        id: `ring-${finger}`,
        jewelryType: "ring",
        materialType: config.materialType,
        x: x + config.offsetXNorm,
        y: y + config.offsetYNorm,
        widthNorm: ringWidthNorm,
        rotationRad: rotationRad + degToRad(config.rotationOffsetDeg),
        opacity: 1,
        assetUrl: config.primaryAssetUrl,
        anchorX: config.anchorX,
        anchorY: config.anchorY,
        wrapShading: config.wrapShading ?? true,
        archFactor: dynamicArch,
        wrapStrength: config.wrapStrength ?? 0.82,
        centerRigidSpan: config.centerRigidSpan ?? 0,
        raisedSetting: config.raisedSetting ?? (config.centerRigidSpan ?? 0) > 0,
        pitchRad,
        zDepth: (mcp.z ?? 0) * 0.6 + (pip.z ?? 0) * 0.4,
      },
      manual
    ),
  ];
}

/**
 * BRACELET SOLVER
 * Tracks wrist position, anatomical wrist diameter, and forearm angle using
 * MediaPipe HandLandmarker (and optional PoseLandmarker elbow for forearm axis),
 * keeping cuffs seated cleanly behind the wrist crease rather than over the palm.
 */
export function solveBraceletPlacement(
  handLandmarks: readonly NormalizedLandmark[],
  config: VtoAssetConfig,
  manual: VtoManualAdjustment,
  frameAspect = 1,
  poseLandmarks?: readonly NormalizedLandmark[]
): VtoPlacementTransform[] {
  const safeAspect = safeFrameAspect(frameAspect);
  const wrist = handLandmarks[0];
  const indexMcp = handLandmarks[5];
  const middleMcp = handLandmarks[9];
  const ringMcp = handLandmarks[13];
  const pinkyMcp = handLandmarks[17];

  if (!wrist || !indexMcp || !middleMcp || !pinkyMcp) return [];

  // Palm centroid gives a far steadier forearm-to-hand axis than a single knuckle
  const palmCenter: NormalizedLandmark = {
    x: ringMcp
      ? (indexMcp.x + middleMcp.x + ringMcp.x + pinkyMcp.x) / 4
      : (indexMcp.x + middleMcp.x + pinkyMcp.x) / 3,
    y: ringMcp
      ? (indexMcp.y + middleMcp.y + ringMcp.y + pinkyMcp.y) / 4
      : (indexMcp.y + middleMcp.y + pinkyMcp.y) / 3,
  };

  const palmWidthIso = Math.max(0.035, distIso(indexMcp, pinkyMcp, safeAspect));
  const palmLenIso = Math.max(0.04, distIso(wrist, palmCenter, safeAspect));

  // Optional PoseLandmarker elbow refinement when upper arm is visible
  let axisAngle = angleIso(wrist, palmCenter, safeAspect);
  if (poseLandmarks) {
    const leftPoseWrist = poseLandmarks[15];
    const leftElbow = poseLandmarks[13];
    const rightPoseWrist = poseLandmarks[16];
    const rightElbow = poseLandmarks[14];

    const leftDist = leftPoseWrist
      ? distIso(wrist, leftPoseWrist, safeAspect)
      : Infinity;
    const rightDist = rightPoseWrist
      ? distIso(wrist, rightPoseWrist, safeAspect)
      : Infinity;

    if (
      leftDist < rightDist &&
      leftDist < 0.14 &&
      leftPoseWrist &&
      (leftPoseWrist.visibility ?? 1) > 0.35 &&
      leftElbow &&
      (leftElbow.visibility ?? 0) > 0.4
    ) {
      axisAngle = angleIso(leftElbow, wrist, safeAspect);
    } else if (
      rightDist < 0.14 &&
      rightPoseWrist &&
      (rightPoseWrist.visibility ?? 1) > 0.35 &&
      rightElbow &&
      (rightElbow.visibility ?? 0) > 0.4
    ) {
      axisAngle = angleIso(rightElbow, wrist, safeAspect);
    }
  }

  // Step 17% of palm length back along the forearm behind the wrist crease
  const stepIso = palmLenIso * 0.17;
  const x = wrist.x - (Math.cos(axisAngle) * stepIso) / safeAspect;
  const y = wrist.y - Math.sin(axisAngle) * stepIso;

  // Bracelet runs perpendicular to the forearm axis
  const rotationRad = axisAngle + Math.PI / 2;

  // Estimate 3D wrist/forearm pitch so cuff arch curves naturally with wrist perspective
  const palmCenterZ =
    ringMcp
      ? ((indexMcp.z ?? 0) + (middleMcp.z ?? 0) + (ringMcp.z ?? 0) + (pinkyMcp.z ?? 0)) / 4
      : ((indexMcp.z ?? 0) + (middleMcp.z ?? 0) + (pinkyMcp.z ?? 0)) / 3;
  const wristDz = palmCenterZ - (wrist.z ?? 0);
  const pitchRad = clamp(
    Math.atan2(-wristDz, Math.max(0.05, palmLenIso)),
    -0.65,
    0.65
  );
  const baseArch = config.archFactor ?? 0.115;
  const dynamicArch = clamp(baseArch + Math.sin(pitchRad) * 0.12, -0.2, 0.2);

  // Wrap slightly past the wrist contour (+8.5% outer metal thickness like a real rigid hinged bangle)
  const wristDiameterIso = clamp(
    palmWidthIso * 0.92,
    palmLenIso * 0.58,
    palmLenIso * 0.98
  );
  const widthNorm =
    isoToWidthNorm(wristDiameterIso * 1.085, safeAspect) * config.defaultScale;

  return [
    applyManualAdjustment(
      {
        id: "bracelet-primary",
        jewelryType: "bracelet",
        materialType: config.materialType,
        x: x + config.offsetXNorm,
        y: y + config.offsetYNorm,
        widthNorm,
        rotationRad: rotationRad + degToRad(config.rotationOffsetDeg),
        opacity: 1,
        assetUrl: config.primaryAssetUrl,
        anchorX: config.anchorX,
        anchorY: config.anchorY,
        wrapShading: config.wrapShading ?? true,
        archFactor: dynamicArch,
        wrapStrength: config.wrapStrength ?? 0.88,
        centerRigidSpan: config.centerRigidSpan ?? 0,
        raisedSetting: config.raisedSetting ?? false,
        pitchRad,
        zDepth: wrist.z ?? 0,
      },
      manual
    ),
  ];
}

function parseFiniteNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function parseAnchorPoint(value: unknown): { x: number; y: number } | null {
  if (typeof value !== "object" || value === null) return null;
  const record = value as Record<string, unknown>;
  const x = parseFiniteNumber(record.x);
  const y = parseFiniteNumber(record.y);
  if (x === null || y === null) return null;
  return { x, y };
}

/**
 * STUDIO MODEL PREVIEW SOLVER (Mode 1 — completely decoupled from live camera tracking)
 * Resolves calibrated anatomical placements on studio model photography.
 */
export function solvePresetModelPlacements(
  anchors: Record<string, unknown>,
  config: VtoAssetConfig,
  manual: VtoManualAdjustment
): VtoPlacementTransform[] {
  if (!anchors || typeof anchors !== "object") {
    return [];
  }

  const safeScale =
    Number.isFinite(config.defaultScale) && config.defaultScale > 0
      ? config.defaultScale
      : 1;
  const safeOffsetX = Number.isFinite(config.offsetXNorm)
    ? config.offsetXNorm
    : 0;
  const safeOffsetY = Number.isFinite(config.offsetYNorm)
    ? config.offsetYNorm
    : 0;
  const safeRotDeg = Number.isFinite(config.rotationOffsetDeg)
    ? config.rotationOffsetDeg
    : 0;

  if (config.jewelryType === "earring") {
    const left = parseAnchorPoint(anchors.leftEar);
    const right = parseAnchorPoint(anchors.rightEar);
    const parsedFaceWidth = parseFiniteNumber(anchors.faceWidth);
    const faceWidth =
      parsedFaceWidth !== null && parsedFaceWidth > 0.05
        ? clamp(parsedFaceWidth, 0.08, 0.95)
        : 0.388;
    // True-to-size calibration against ~135 mm adult bizygomatic width (28 mm drop -> 8.5 mm W; 15 mm huggie -> 6.7 mm W)
    const trueWidthMm = clamp(resolveTrueEarringWidthMm(config), 3.5, 28);
    const mmRatio = clamp(trueWidthMm / 135, 0.025, 0.22);
    const widthNorm = faceWidth * mmRatio * safeScale;

    const list: VtoPlacementTransform[] = [];
    if (left) {
      list.push(
        applyManualAdjustment(
          {
            id: "preset-earring-left",
            jewelryType: "earring",
            materialType: config.materialType,
            earringStyle: config.earringStyle ?? "drop",
            x: left.x + safeOffsetX,
            y: left.y + safeOffsetY,
            widthNorm,
            rotationRad: degToRad(safeRotDeg),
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
            jewelryType: "earring",
            materialType: config.materialType,
            earringStyle: config.earringStyle ?? "drop",
            x: right.x - safeOffsetX,
            y: right.y + safeOffsetY,
            widthNorm,
            rotationRad: -degToRad(safeRotDeg),
            flipX: config.bilateralMode !== "pair_distinct",
            opacity: 1,
            assetUrl:
              config.bilateralMode === "pair_distinct" &&
              config.secondaryAssetUrl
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
    const neck = parseAnchorPoint(anchors.neckCenter);
    if (!neck) return [];
    const parsedNeckWidth = parseFiniteNumber(anchors.neckWidth);
    const parsedShoulderWidth = parseFiniteNumber(anchors.shoulderWidth);
    const rawNeckWidth =
      parsedNeckWidth !== null && parsedNeckWidth > 0.05
        ? parsedNeckWidth
        : (parsedShoulderWidth !== null && parsedShoulderWidth > 0.1
            ? parsedShoulderWidth
            : 0.72) * 0.42;
    const neckWidth = clamp(rawNeckWidth, 0.08, 0.9);
    const dropRatio = clamp(config.necklaceDropRatio ?? 0.65, 0.4, 1.0);
    const drapeStretchY = clamp(0.9 + (dropRatio - 0.55) * 0.32, 0.85, 1.15);

    return [
      applyManualAdjustment(
        {
          id: "preset-necklace",
          jewelryType: "necklace",
          materialType: config.materialType,
          x: neck.x + safeOffsetX,
          y: neck.y + safeOffsetY,
          widthNorm: neckWidth * safeScale,
          rotationRad: degToRad(safeRotDeg),
          scaleX: 1,
          scaleY: drapeStretchY,
          opacity: 1,
          assetUrl: config.primaryAssetUrl,
          anchorX: config.anchorX,
          anchorY: config.anchorY,
          raisedSetting: config.raisedSetting ?? true,
        },
        manual
      ),
    ];
  }

  if (config.jewelryType === "ring") {
    const finger = manual.selectedFinger ?? config.defaultFinger ?? "ring";
    const rawSlot = anchors[finger] ?? anchors.ring;
    const slotPoint = parseAnchorPoint(rawSlot);
    if (!slotPoint) return [];
    const slotRec = rawSlot as Record<string, unknown>;
    const rawWidth = parseFiniteNumber(slotRec.width);
    const slotWidth =
      rawWidth !== null && rawWidth > 0.01 ? clamp(rawWidth, 0.02, 0.5) : 0.082;
    const slotAngleDeg = parseFiniteNumber(slotRec.angleDeg) ?? 0;
    const slotArchFactor = parseFiniteNumber(slotRec.archFactor);

    return [
      applyManualAdjustment(
        {
          id: `preset-ring-${finger}`,
          jewelryType: "ring",
          materialType: config.materialType,
          x: slotPoint.x + safeOffsetX,
          y: slotPoint.y + safeOffsetY,
          widthNorm: slotWidth * safeScale,
          rotationRad: degToRad(slotAngleDeg + safeRotDeg),
          opacity: 1,
          assetUrl: config.primaryAssetUrl,
          anchorX: config.anchorX,
          anchorY: config.anchorY,
          wrapShading: config.wrapShading ?? true,
          archFactor: slotArchFactor ?? config.archFactor ?? 0.085,
          wrapStrength: config.wrapStrength ?? 0.84,
          centerRigidSpan: config.centerRigidSpan ?? 0,
          raisedSetting:
            config.raisedSetting ?? (config.centerRigidSpan ?? 0) > 0,
        },
        manual
      ),
    ];
  }

  if (config.jewelryType === "bracelet") {
    const rawWrist = anchors.wrist;
    const wristPoint = parseAnchorPoint(rawWrist);
    if (!wristPoint) return [];
    const wristRec = rawWrist as Record<string, unknown>;
    const rawWidth = parseFiniteNumber(wristRec.width);
    const wristWidth =
      rawWidth !== null && rawWidth > 0.02 ? clamp(rawWidth, 0.05, 0.65) : 0.194;
    const wristAngleDeg = parseFiniteNumber(wristRec.angleDeg) ?? -68;
    const wristArchFactor = parseFiniteNumber(wristRec.archFactor);

    return [
      applyManualAdjustment(
        {
          id: "preset-bracelet",
          jewelryType: "bracelet",
          materialType: config.materialType,
          x: wristPoint.x + safeOffsetX,
          y: wristPoint.y + safeOffsetY,
          widthNorm: wristWidth * safeScale,
          rotationRad: degToRad(wristAngleDeg + safeRotDeg),
          opacity: 1,
          assetUrl: config.primaryAssetUrl,
          anchorX: config.anchorX,
          anchorY: config.anchorY,
          wrapShading: config.wrapShading ?? true,
          archFactor: wristArchFactor ?? config.archFactor ?? 0.115,
          wrapStrength: config.wrapStrength ?? 0.88,
          centerRigidSpan: config.centerRigidSpan ?? 0,
          raisedSetting: config.raisedSetting ?? false,
        },
        manual
      ),
    ];
  }

  return [];
}

/**
 * Honest manual fallback transform when MediaPipe cannot detect landmarks on an uploaded photo.
 */
export function buildManualFallbackPlacement(
  config: VtoAssetConfig,
  manual: VtoManualAdjustment
): VtoPlacementTransform {
  const defaultWidthByType = {
    earring: 0.075,
    necklace: 0.32,
    ring: 0.11,
    bracelet: 0.24,
  } as const;

  return applyManualAdjustment(
    {
      id: "manual-fallback",
      jewelryType: config.jewelryType,
      materialType: config.materialType,
      earringStyle: config.earringStyle,
      x: 0.5 + config.offsetXNorm,
      y: 0.5 + config.offsetYNorm,
      widthNorm: defaultWidthByType[config.jewelryType] * config.defaultScale,
      rotationRad: degToRad(config.rotationOffsetDeg),
      opacity: 1,
      assetUrl: config.primaryAssetUrl,
      anchorX: config.anchorX,
      anchorY: config.anchorY,
      wrapShading: config.wrapShading,
      archFactor: config.archFactor,
      wrapStrength: config.wrapStrength,
      centerRigidSpan: config.centerRigidSpan,
      raisedSetting: config.raisedSetting,
    },
    manual
  );
}
