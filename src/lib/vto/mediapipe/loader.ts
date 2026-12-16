import {
  FaceLandmarker,
  FilesetResolver,
  HandLandmarker,
  PoseLandmarker,
} from "@mediapipe/tasks-vision";

type RunningMode = "IMAGE" | "VIDEO";

const DEFAULT_WASM_URL =
  process.env.NEXT_PUBLIC_MEDIAPIPE_WASM_URL ??
  "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.22/wasm";

const MODEL_URLS = {
  face: "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task",
  hand: "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task",
  pose: "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task",
} as const;

let filesetPromise: Promise<
  Awaited<ReturnType<typeof FilesetResolver.forVisionTasks>>
> | null = null;

// Singleton caches prevent re-downloading WASM / .task models when switching jewelry or categories.
const faceCache = new Map<RunningMode, Promise<FaceLandmarker>>();
const handCache = new Map<RunningMode, Promise<HandLandmarker>>();
const poseCache = new Map<RunningMode, Promise<PoseLandmarker>>();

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

export function getFaceLandmarker(
  runningMode: RunningMode
): Promise<FaceLandmarker> {
  const existing = faceCache.get(runningMode);
  if (existing) return existing;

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
    faceCache.delete(runningMode);
    throw err;
  });

  faceCache.set(runningMode, promise);
  return promise;
}

export function getHandLandmarker(
  runningMode: RunningMode
): Promise<HandLandmarker> {
  const existing = handCache.get(runningMode);
  if (existing) return existing;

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
    handCache.delete(runningMode);
    throw err;
  });

  handCache.set(runningMode, promise);
  return promise;
}

export function getPoseLandmarker(
  runningMode: RunningMode
): Promise<PoseLandmarker> {
  const existing = poseCache.get(runningMode);
  if (existing) return existing;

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
    poseCache.delete(runningMode);
    throw err;
  });

  poseCache.set(runningMode, promise);
  return promise;
}

// Backwards-compatible aliases
export const createFaceLandmarker = getFaceLandmarker;
export const createHandLandmarker = getHandLandmarker;
export const createPoseLandmarker = getPoseLandmarker;
