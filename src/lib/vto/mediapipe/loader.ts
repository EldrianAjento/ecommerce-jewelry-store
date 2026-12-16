import {
  FaceLandmarker,
  FilesetResolver,
  HandLandmarker,
  PoseLandmarker,
} from "@mediapipe/tasks-vision";

type RunningMode = "IMAGE" | "VIDEO";

const DEFAULT_WASM_URL =
  process.env.NEXT_PUBLIC_MEDIAPIPE_WASM_URL?.trim() ||
  "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.4.0/wasm";

const MODEL_URLS = {
  face: "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task",
  hand: "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task",
  pose: "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task",
} as const;

let filesetPromise: Promise<
  Awaited<ReturnType<typeof FilesetResolver.forVisionTasks>>
> | null = null;

interface ManagedLandmarker<T extends { setOptions: (opts: { runningMode: RunningMode }) => Promise<void>; close: () => void }> {
  promise: Promise<T>;
  mode: RunningMode;
}

// One singleton per task (3 total instead of 6) switches runningMode via setOptions()
// to keep WebGL context usage safely below iOS Safari's ~8-context limit.
let faceSlot: ManagedLandmarker<FaceLandmarker> | null = null;
let handSlot: ManagedLandmarker<HandLandmarker> | null = null;
let poseSlot: ManagedLandmarker<PoseLandmarker> | null = null;

// Detector-scoped monotonic timestamp prevents C++ timestamp assertions across rapid camera restarts.
let globalLastVideoTs = 0;

export function getNextMonotonicVideoTimestamp(nowMs: number): number {
  const candidate = Number.isFinite(nowMs) ? Math.round(nowMs) : globalLastVideoTs + 1;
  const next = Math.max(globalLastVideoTs + 1, candidate);
  globalLastVideoTs = next;
  return next;
}

async function getVisionFileset() {
  if (!filesetPromise) {
    filesetPromise = FilesetResolver.forVisionTasks(DEFAULT_WASM_URL).catch(
      (err) => {
        filesetPromise = null;
        throw err;
      }
    );
  }
  return filesetPromise;
}

export async function getFaceLandmarker(
  runningMode: RunningMode
): Promise<FaceLandmarker> {
  if (!faceSlot) {
    const promise = (async () => {
      const vision = await getVisionFileset();
      try {
        return await FaceLandmarker.createFromOptions(vision, {
          baseOptions: { modelAssetPath: MODEL_URLS.face, delegate: "GPU" },
          runningMode,
          numFaces: 1,
          minFaceDetectionConfidence: 0.45,
          minFacePresenceConfidence: 0.45,
          minTrackingConfidence: 0.45,
        });
      } catch {
        return FaceLandmarker.createFromOptions(vision, {
          baseOptions: { modelAssetPath: MODEL_URLS.face, delegate: "CPU" },
          runningMode,
          numFaces: 1,
          minFaceDetectionConfidence: 0.45,
          minFacePresenceConfidence: 0.45,
          minTrackingConfidence: 0.45,
        });
      }
    })().catch((err) => {
      faceSlot = null;
      throw err;
    });
    faceSlot = { promise, mode: runningMode };
    return promise;
  }

  const slot = faceSlot;
  const instance = await slot.promise;
  if (slot.mode !== runningMode) {
    await instance.setOptions({ runningMode });
    slot.mode = runningMode;
  }
  return instance;
}

export async function getHandLandmarker(
  runningMode: RunningMode
): Promise<HandLandmarker> {
  if (!handSlot) {
    const promise = (async () => {
      const vision = await getVisionFileset();
      try {
        return await HandLandmarker.createFromOptions(vision, {
          baseOptions: { modelAssetPath: MODEL_URLS.hand, delegate: "GPU" },
          runningMode,
          numHands: 2,
          minHandDetectionConfidence: 0.45,
          minHandPresenceConfidence: 0.45,
          minTrackingConfidence: 0.45,
        });
      } catch {
        return HandLandmarker.createFromOptions(vision, {
          baseOptions: { modelAssetPath: MODEL_URLS.hand, delegate: "CPU" },
          runningMode,
          numHands: 2,
          minHandDetectionConfidence: 0.45,
          minHandPresenceConfidence: 0.45,
          minTrackingConfidence: 0.45,
        });
      }
    })().catch((err) => {
      handSlot = null;
      throw err;
    });
    handSlot = { promise, mode: runningMode };
    return promise;
  }

  const slot = handSlot;
  const instance = await slot.promise;
  if (slot.mode !== runningMode) {
    await instance.setOptions({ runningMode });
    slot.mode = runningMode;
  }
  return instance;
}

export async function getPoseLandmarker(
  runningMode: RunningMode
): Promise<PoseLandmarker> {
  if (!poseSlot) {
    const promise = (async () => {
      const vision = await getVisionFileset();
      try {
        return await PoseLandmarker.createFromOptions(vision, {
          baseOptions: { modelAssetPath: MODEL_URLS.pose, delegate: "GPU" },
          runningMode,
          numPoses: 1,
          minPoseDetectionConfidence: 0.45,
          minPosePresenceConfidence: 0.45,
          minTrackingConfidence: 0.45,
        });
      } catch {
        return PoseLandmarker.createFromOptions(vision, {
          baseOptions: { modelAssetPath: MODEL_URLS.pose, delegate: "CPU" },
          runningMode,
          numPoses: 1,
          minPoseDetectionConfidence: 0.45,
          minPosePresenceConfidence: 0.45,
          minTrackingConfidence: 0.45,
        });
      }
    })().catch((err) => {
      poseSlot = null;
      throw err;
    });
    poseSlot = { promise, mode: runningMode };
    return promise;
  }

  const slot = poseSlot;
  const instance = await slot.promise;
  if (slot.mode !== runningMode) {
    await instance.setOptions({ runningMode });
    slot.mode = runningMode;
  }
  return instance;
}

/**
 * Releases MediaPipe WASM/WebGL contexts cleanly when unmounting the Try-On Studio.
 */
export async function disposeLandmarkers(): Promise<void> {
  const slots = [faceSlot, handSlot, poseSlot];
  faceSlot = null;
  handSlot = null;
  poseSlot = null;
  globalLastVideoTs = 0;

  await Promise.allSettled(
    slots.map(async (slot) => {
      if (!slot) return;
      try {
        const instance = await slot.promise;
        instance.close();
      } catch {
        // Ignore errors from already-failed or closed instances
      }
    })
  );
}

// Backwards-compatible aliases
export const createFaceLandmarker = getFaceLandmarker;
export const createHandLandmarker = getHandLandmarker;
export const createPoseLandmarker = getPoseLandmarker;
