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

let filesetPromise: Promise<Awaited<ReturnType<typeof FilesetResolver.forVisionTasks>>> | null =
  null;

async function getVisionFileset() {
  if (!filesetPromise) {
    filesetPromise = FilesetResolver.forVisionTasks(DEFAULT_WASM_URL);
  }
  return filesetPromise;
}

export async function createFaceLandmarker(
  runningMode: RunningMode
): Promise<FaceLandmarker> {
  const vision = await getVisionFileset();
  try {
    return await FaceLandmarker.createFromOptions(vision, {
      baseOptions: { modelAssetPath: MODEL_URLS.face, delegate: "GPU" },
      runningMode,
      numFaces: 1,
    });
  } catch {
    return FaceLandmarker.createFromOptions(vision, {
      baseOptions: { modelAssetPath: MODEL_URLS.face, delegate: "CPU" },
      runningMode,
      numFaces: 1,
    });
  }
}

export async function createHandLandmarker(
  runningMode: RunningMode
): Promise<HandLandmarker> {
  const vision = await getVisionFileset();
  try {
    return await HandLandmarker.createFromOptions(vision, {
      baseOptions: { modelAssetPath: MODEL_URLS.hand, delegate: "GPU" },
      runningMode,
      numHands: 2,
    });
  } catch {
    return HandLandmarker.createFromOptions(vision, {
      baseOptions: { modelAssetPath: MODEL_URLS.hand, delegate: "CPU" },
      runningMode,
      numHands: 2,
    });
  }
}

export async function createPoseLandmarker(
  runningMode: RunningMode
): Promise<PoseLandmarker> {
  const vision = await getVisionFileset();
  try {
    return await PoseLandmarker.createFromOptions(vision, {
      baseOptions: { modelAssetPath: MODEL_URLS.pose, delegate: "GPU" },
      runningMode,
      numPoses: 1,
    });
  } catch {
    return PoseLandmarker.createFromOptions(vision, {
      baseOptions: { modelAssetPath: MODEL_URLS.pose, delegate: "CPU" },
      runningMode,
      numPoses: 1,
    });
  }
}
