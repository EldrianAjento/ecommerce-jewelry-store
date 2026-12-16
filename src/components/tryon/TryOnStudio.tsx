"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
} from "react";
import Image from "next/image";
import Link from "next/link";
import type {
  FaceLandmarker,
  HandLandmarker,
  PoseLandmarker,
} from "@mediapipe/tasks-vision";
import {
  Camera,
  CameraOff,
  Download,
  Image as ImageIcon,
  Info,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  ShoppingBag,
  Sliders,
  Sparkles,
  Trash2,
  Upload,
  User,
} from "lucide-react";
import { useStore } from "@/components/providers/StoreProvider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Slider } from "@/components/ui/slider";
import { formatPhpFromCentavos } from "@/lib/money";
import {
  loadSanitizedLocalPhoto,
  startCameraStream,
  stopCameraStream,
} from "@/lib/vto/camera";
import {
  disposeLandmarkers,
  getFaceLandmarker,
  getHandLandmarker,
  getNextMonotonicVideoTimestamp,
  getPoseLandmarker,
} from "@/lib/vto/mediapipe/loader";
import { TransformSmoother } from "@/lib/vto/positioning/smoothing";
import {
  buildManualFallbackPlacement,
  solveBraceletPlacement,
  solveEarringPlacements,
  solveNecklacePlacement,
  solvePresetModelPlacements,
  solveRingPlacement,
} from "@/lib/vto/positioning/solvers";
import {
  exportCanvasSnapshot,
  loadCorsImage,
  renderVtoFrame,
} from "@/lib/vto/renderer/canvas2d";
import {
  sampleBackgroundFrameBuffer,
  SceneLightingTracker,
  type SampledFrameBuffer,
} from "@/lib/vto/renderer/lighting";
import {
  DEFAULT_VTO_ADJUSTMENT,
  type CachedPhotoLandmarks,
  type RingFinger,
  type VtoAssetConfig,
  type VtoCategory,
  type VtoManualAdjustment,
  type VtoMode,
  type VtoPlacementTransform,
  type VtoTrackingTelemetry,
} from "@/lib/vto/types";
import {
  getAvailableStock,
  type CatalogProduct,
  type VtoPresetModel,
} from "@/types/catalog";

interface TryOnStudioProps {
  products: CatalogProduct[];
  presetModels: VtoPresetModel[];
  initialProductSlug?: string;
}

const VTO_CATEGORIES: Array<{
  id: VtoCategory;
  label: string;
  cameraHint: string;
}> = [
  {
    id: "earring",
    label: "Earrings",
    cameraHint: "Face forward in even light with both ears unobstructed.",
  },
  {
    id: "necklace",
    label: "Necklaces",
    cameraHint: "Frame your face, neck, and upper shoulders cleanly.",
  },
  {
    id: "ring",
    label: "Rings",
    cameraHint: "Hold your hand open with the back of your fingers facing the camera.",
  },
  {
    id: "bracelet",
    label: "Bracelets",
    cameraHint: "Show your wrist and lower forearm cleanly in bright light.",
  },
];

const FINGERS: Array<{ id: RingFinger; label: string }> = [
  { id: "ring", label: "Ring" },
  { id: "middle", label: "Middle" },
  { id: "index", label: "Index" },
  { id: "pinky", label: "Pinky" },
];

const COAST_HOLD_MS = 320;
const COAST_FADE_MS = 220;

export function TryOnStudio({
  products,
  presetModels,
  initialProductSlug,
}: TryOnStudioProps) {
  const { addToCart } = useStore();

  const vtoProducts = useMemo(
    () => products.filter((p) => p.isVtoEnabled && p.vtoConfig),
    [products]
  );

  const initialProduct =
    vtoProducts.find((p) => p.slug === initialProductSlug) ?? vtoProducts[0];

  const [activeCategory, setActiveCategory] = useState<VtoCategory>(
    initialProduct?.vtoConfig?.jewelryType ?? "earring"
  );
  const [selectedProductId, setSelectedProductId] = useState<string>(
    initialProduct?.id ?? ""
  );
  const [selectedVariantId, setSelectedVariantId] = useState<string>(
    initialProduct?.variants.find((v) => v.isDefault)?.id ??
      initialProduct?.variants[0]?.id ??
      ""
  );
  const [mode, setMode] = useState<VtoMode>("model");
  const [selectedModelId, setSelectedModelId] = useState<string>("");
  const [adjustment, setAdjustment] = useState<VtoManualAdjustment>(() => ({
    ...DEFAULT_VTO_ADJUSTMENT,
    selectedFinger: initialProduct?.vtoConfig?.defaultFinger ?? "ring",
  }));
  const [facingMode, setFacingMode] = useState<"user" | "environment">("user");
  const [downloadConsent, setDownloadConsent] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [hasUploadedPhoto, setHasUploadedPhoto] = useState(false);
  const [mobileControlsOpen, setMobileControlsOpen] = useState(false);
  const [resizeTick, setResizeTick] = useState(0);
  const [telemetry, setTelemetry] = useState<VtoTrackingTelemetry>({
    mode: "model",
    trackingState: "preset-anchors",
    label: "Studio Model Preview · Calibrated Anatomical Anchors",
    hint: "Model preview mode — switch to Upload Photo or Live Camera to try on yourself.",
  });

  const stageContainerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  // Uploaded photo & cached raw MediaPipe landmarks so product/finger changes never re-upload or use stale overlays
  const uploadedPhotoRef = useRef<HTMLImageElement | null>(null);
  const photoLandmarksRef = useRef<CachedPhotoLandmarks>({});
  const photoUploadIdRef = useRef(0);
  const photoRenderSeqRef = useRef(0);
  const modeRef = useRef<VtoMode>(mode);
  const staticFrameProbeRef = useRef<{
    key: string;
    buffer: SampledFrameBuffer | null;
  }>({ key: "", buffer: null });
  const lightingTrackerRef = useRef<SceneLightingTracker>(
    new SceneLightingTracker()
  );

  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  const [prevInitialSlug, setPrevInitialSlug] = useState(initialProductSlug);
  if (initialProductSlug !== prevInitialSlug) {
    setPrevInitialSlug(initialProductSlug);
    if (initialProductSlug) {
      const match = vtoProducts.find((p) => p.slug === initialProductSlug);
      if (match && match.vtoConfig) {
        setActiveCategory(match.vtoConfig.jewelryType);
        setSelectedProductId(match.id);
        const preferred =
          match.variants.find((v) => v.isDefault && getAvailableStock(v) > 0) ??
          match.variants.find((v) => getAvailableStock(v) > 0) ??
          match.variants[0];
        setSelectedVariantId(preferred?.id ?? "");
        if (match.vtoConfig.defaultFinger) {
          setAdjustment((prev) => ({
            ...prev,
            selectedFinger: match.vtoConfig?.defaultFinger ?? prev.selectedFinger,
          }));
        }
      }
    }
  }

  // Release MediaPipe WebGL/WASM contexts when leaving the Virtual Try-On Studio
  useEffect(() => {
    return () => {
      void disposeLandmarkers();
    };
  }, []);

  // Live camera refs (decoupled from React render cycle to prevent 20Hz re-renders & camera restarts)
  const smootherMapRef = useRef<Map<string, TransformSmoother>>(new Map());
  const assetImagesRef = useRef<Map<string, HTMLImageElement>>(new Map());
  const adjustmentRef = useRef(adjustment);
  const lastTelemetryKeyRef = useRef("");

  const categoryProducts = useMemo(
    () =>
      vtoProducts.filter((p) => p.vtoConfig?.jewelryType === activeCategory),
    [vtoProducts, activeCategory]
  );

  const selectedProduct =
    categoryProducts.find((p) => p.id === selectedProductId) ??
    categoryProducts[0] ??
    null;

  const selectedVariant =
    selectedProduct?.variants.find((v) => v.id === selectedVariantId) ??
    selectedProduct?.variants.find((v) => v.isDefault) ??
    selectedProduct?.variants[0];

  const categoryModels = useMemo(
    () => presetModels.filter((m) => m.jewelryType === activeCategory),
    [presetModels, activeCategory]
  );

  const activeModel =
    categoryModels.find((m) => m.id === selectedModelId) ?? categoryModels[0];

  const activeCategoryMeta =
    VTO_CATEGORIES.find((c) => c.id === activeCategory) ?? VTO_CATEGORIES[0];

  const vtoAssetConfig: VtoAssetConfig | null = useMemo(() => {
    const cfg = selectedProduct?.vtoConfig;
    if (!cfg) return null;
    return {
      productId: selectedProduct.id,
      jewelryType: cfg.jewelryType,
      primaryAssetUrl: cfg.assetUrl,
      secondaryAssetUrl: cfg.secondaryAssetUrl ?? null,
      anchorX: cfg.anchorX,
      anchorY: cfg.anchorY,
      referenceWidthPx: cfg.referenceWidthPx,
      referenceHeightPx: cfg.referenceHeightPx,
      defaultScale: cfg.defaultScale,
      physicalWidthMm: cfg.physicalWidthMm,
      physicalHeightMm: cfg.physicalHeightMm,
      rotationOffsetDeg: cfg.rotationOffsetDeg,
      offsetXNorm: cfg.offsetXNorm,
      offsetYNorm: cfg.offsetYNorm,
      bilateralMode: cfg.bilateralMode,
      earringStyle: cfg.earringStyle,
      necklaceDropRatio: cfg.necklaceDropRatio,
      defaultFinger: cfg.defaultFinger,
      wrapShading: cfg.wrapShading,
      materialType: cfg.materialType,
      archFactor: cfg.archFactor,
      wrapStrength: cfg.wrapStrength,
      centerRigidSpan: cfg.centerRigidSpan,
      raisedSetting: cfg.raisedSetting,
    };
  }, [selectedProduct]);

  const vtoAssetConfigRef = useRef<VtoAssetConfig | null>(vtoAssetConfig);

  useEffect(() => {
    adjustmentRef.current = adjustment;
  }, [adjustment]);

  useEffect(() => {
    vtoAssetConfigRef.current = vtoAssetConfig;
    smootherMapRef.current.clear();
  }, [vtoAssetConfig]);

  // Preload active jewelry PNG assets cleanly into assetImagesRef so live camera can switch items seamlessly
  useEffect(() => {
    if (!vtoAssetConfig) return;
    let cancelled = false;

    async function preloadAssets() {
      if (!vtoAssetConfig) return;
      try {
        const primary = await loadCorsImage(vtoAssetConfig.primaryAssetUrl);
        if (!cancelled) {
          assetImagesRef.current.set(vtoAssetConfig.primaryAssetUrl, primary);
        }
        if (vtoAssetConfig.secondaryAssetUrl) {
          const sec = await loadCorsImage(vtoAssetConfig.secondaryAssetUrl);
          if (!cancelled) {
            assetImagesRef.current.set(vtoAssetConfig.secondaryAssetUrl, sec);
          }
        }
      } catch {
        // Handled cleanly in render/mode error boundary
      }
    }

    void preloadAssets();
    return () => {
      cancelled = true;
    };
  }, [vtoAssetConfig]);

  // Re-render crisp high-DPI canvas on window resize / portrait <-> landscape orientation change
  useEffect(() => {
    const el = stageContainerRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => {
      setResizeTick((t) => t + 1);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const updateTelemetrySafe = useCallback((next: VtoTrackingTelemetry) => {
    const key = `${next.mode}|${next.trackingState}|${next.label}|${next.hint ?? ""}`;
    if (lastTelemetryKeyRef.current === key) return;
    lastTelemetryKeyRef.current = key;
    setTelemetry(next);
  }, []);

  const stopLiveCamera = useCallback(() => {
    stopCameraStream(streamRef.current);
    streamRef.current = null;
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  // Always stop hardware camera tracks when tab hides or component unmounts
  useEffect(() => {
    const onVisibilityChange = () => {
      if (document.hidden && mode === "camera") {
        stopLiveCamera();
        setMode("model");
      }
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      document.removeEventListener("visibilitychange", onVisibilityChange);
      stopLiveCamera();
    };
  }, [mode, stopLiveCamera]);

  function handleCategoryChange(cat: VtoCategory) {
    setActiveCategory(cat);
    const firstProd = vtoProducts.find(
      (p) => p.vtoConfig?.jewelryType === cat
    );
    if (firstProd) {
      setSelectedProductId(firstProd.id);
      const defVar =
        firstProd.variants.find((v) => v.isDefault) ?? firstProd.variants[0];
      setSelectedVariantId(defVar?.id ?? "");
    }
    const firstModel = presetModels.find((m) => m.jewelryType === cat);
    setSelectedModelId(firstModel?.id ?? "");
    setAdjustment((prev) => ({
      ...DEFAULT_VTO_ADJUSTMENT,
      selectedFinger: prev.selectedFinger,
    }));
    smootherMapRef.current.clear();
  }

  function handleSelectProduct(product: CatalogProduct) {
    setSelectedProductId(product.id);
    const defVar =
      product.variants.find((v) => v.isDefault) ?? product.variants[0];
    setSelectedVariantId(defVar?.id ?? "");
    if (product.vtoConfig && product.vtoConfig.jewelryType !== activeCategory) {
      setActiveCategory(product.vtoConfig.jewelryType);
      const firstModel = presetModels.find(
        (m) => m.jewelryType === product.vtoConfig?.jewelryType
      );
      if (firstModel) setSelectedModelId(firstModel.id);
    }
    setAdjustment((prev) => ({
      ...DEFAULT_VTO_ADJUSTMENT,
      selectedFinger: prev.selectedFinger,
    }));
    smootherMapRef.current.clear();
  }

  // MODE 1: Studio Model Preview (strictly separate from live camera tracking)
  useEffect(() => {
    if (mode !== "model" || !canvasRef.current) {
      return;
    }

    if (!activeModel || !vtoAssetConfig) {
      const ctx = canvasRef.current.getContext("2d");
      if (ctx) {
        ctx.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
      }
      return;
    }

    let cancelled = false;

    async function drawModelMode() {
      if (!activeModel || !vtoAssetConfig || !canvasRef.current) return;
      try {
        const [bgImg, primaryAsset] = await Promise.all([
          loadCorsImage(activeModel.imageUrl),
          loadCorsImage(vtoAssetConfig.primaryAssetUrl),
        ]);
        assetImagesRef.current.set(vtoAssetConfig.primaryAssetUrl, primaryAsset);
        if (vtoAssetConfig.secondaryAssetUrl) {
          const sec = await loadCorsImage(vtoAssetConfig.secondaryAssetUrl);
          assetImagesRef.current.set(vtoAssetConfig.secondaryAssetUrl, sec);
        }

        if (cancelled || !canvasRef.current) return;

        const placements = solvePresetModelPlacements(
          activeModel.anchors,
          vtoAssetConfig,
          adjustment
        );

        // Cache low-res lighting & skin-boundary probe once per preset model image
        if (staticFrameProbeRef.current.key !== activeModel.imageUrl) {
          staticFrameProbeRef.current = {
            key: activeModel.imageUrl,
            buffer: sampleBackgroundFrameBuffer(
              bgImg,
              bgImg.naturalWidth,
              bgImg.naturalHeight,
              false
            ),
          };
        }

        renderVtoFrame({
          canvas: canvasRef.current,
          backgroundSource: bgImg,
          backgroundWidth: bgImg.naturalWidth,
          backgroundHeight: bgImg.naturalHeight,
          mirrorBackground: false,
          fitMode: "contain",
          placements,
          assetImages: assetImagesRef.current,
          brightness: adjustment.brightness,
          frameBuffer: staticFrameProbeRef.current.buffer,
          autoLighting: adjustment.autoLighting ?? true,
        });

        updateTelemetrySafe({
          mode: "model",
          trackingState: "preset-anchors",
          label: "Studio Model Preview · Calibrated Model Fit",
          hint: "Static model preview (not live camera). Switch to Upload Photo or Live Camera to try on yourself.",
        });
      } catch {
        if (!cancelled) {
          updateTelemetrySafe({
            mode: "model",
            trackingState: "idle",
            label: "Studio Model Preview · Asset Load Error",
            hint: "Unable to load preview imagery. Refresh or choose another piece.",
          });
        }
      }
    }

    void drawModelMode();
    return () => {
      cancelled = true;
    };
  }, [
    mode,
    activeModel,
    vtoAssetConfig,
    adjustment,
    resizeTick,
    updateTelemetrySafe,
  ]);

  // MODE 2: Client-Side Uploaded Photo Mode (caches raw MediaPipe landmarks per photo with async cancellation!)
  const runPhotoRender = useCallback(
    async (
      img: HTMLImageElement,
      config: VtoAssetConfig,
      uploadId: number,
      isCancelled: () => boolean
    ) => {
      if (!canvasRef.current) return;
      const renderSeq = ++photoRenderSeqRef.current;
      const isStale = () =>
        isCancelled() ||
        renderSeq !== photoRenderSeqRef.current ||
        modeRef.current !== "photo" ||
        uploadedPhotoRef.current !== img ||
        photoUploadIdRef.current !== uploadId;

      try {
        const primaryAsset = await loadCorsImage(config.primaryAssetUrl);
        if (isStale()) return;
        assetImagesRef.current.set(config.primaryAssetUrl, primaryAsset);
        if (config.secondaryAssetUrl) {
          const sec = await loadCorsImage(config.secondaryAssetUrl);
          if (isStale()) return;
          assetImagesRef.current.set(config.secondaryAssetUrl, sec);
        }
      } catch {
        if (!isStale()) {
          setPhotoError("Unable to load jewelry overlay image. Please try another piece.");
        }
        return;
      }

      const frameAspect =
        img.naturalHeight > 0 ? img.naturalWidth / img.naturalHeight : 1;
      const cache = photoLandmarksRef.current;

      const needsFace =
        (config.jewelryType === "earring" ||
          config.jewelryType === "necklace") &&
        !cache.hasAttemptedFace;
      const needsPose =
        (config.jewelryType === "necklace" ||
          config.jewelryType === "bracelet") &&
        !cache.hasAttemptedPose;
      const needsHand =
        (config.jewelryType === "ring" || config.jewelryType === "bracelet") &&
        !cache.hasAttemptedHand;

      let detectorLoadFailed = false;

      if (needsFace || needsPose || needsHand) {
        if (!canvasRef.current || isStale()) return;
        renderVtoFrame({
          canvas: canvasRef.current,
          backgroundSource: img,
          backgroundWidth: img.naturalWidth,
          backgroundHeight: img.naturalHeight,
          mirrorBackground: false,
          fitMode: "contain",
          placements: [],
          assetImages: assetImagesRef.current,
          brightness: adjustmentRef.current.brightness,
        });

        updateTelemetrySafe({
          mode: "photo",
          trackingState: "loading-model",
          label: "Photo Preview · Detecting Anatomical Landmarks Locally...",
          hint: "Running MediaPipe inside your browser — your photograph never leaves this device.",
        });

        // Mark attempted upfront so slider moves during load don't launch duplicate detections
        if (needsFace) cache.hasAttemptedFace = true;
        if (needsPose) cache.hasAttemptedPose = true;
        if (needsHand) cache.hasAttemptedHand = true;

        const tasks: Array<Promise<void>> = [];
        if (needsFace) {
          tasks.push(
            getFaceLandmarker("IMAGE").then((det) => {
              if (isStale()) return;
              const res = det.detect(img);
              cache.face = res.faceLandmarks?.[0];
            })
          );
        }
        if (needsPose) {
          tasks.push(
            getPoseLandmarker("IMAGE").then((det) => {
              if (isStale()) return;
              const res = det.detect(img);
              cache.pose = res.landmarks?.[0];
            })
          );
        }
        if (needsHand) {
          tasks.push(
            getHandLandmarker("IMAGE").then((det) => {
              if (isStale()) return;
              const res = det.detect(img);
              cache.hands = res.landmarks ?? [];
              cache.handedness = (res.handedness ?? []).map(
                (h) => h[0]?.categoryName ?? "Unknown"
              );
            })
          );
        }

        const settled = await Promise.allSettled(tasks);
        if (isStale()) return;

        if (settled.some((r) => r.status === "rejected")) {
          detectorLoadFailed = true;
        }
      }

      if (isStale() || !canvasRef.current) return;

      // Solve fresh placements directly from cached raw landmarks for current product & finger
      const manual = adjustmentRef.current;
      let solved: VtoPlacementTransform[] = [];

      if (config.jewelryType === "earring" && cache.face) {
        solved = solveEarringPlacements(cache.face, config, manual, frameAspect);
      } else if (config.jewelryType === "necklace") {
        solved = solveNecklacePlacement(
          { poseLandmarks: cache.pose, faceLandmarks: cache.face },
          config,
          manual,
          frameAspect
        );
      } else if (config.jewelryType === "ring" && cache.hands?.[0]) {
        solved = solveRingPlacement(cache.hands[0], config, manual, frameAspect);
      } else if (config.jewelryType === "bracelet" && cache.hands?.[0]) {
        solved = solveBraceletPlacement(
          cache.hands[0],
          config,
          manual,
          frameAspect,
          cache.pose
        );
      }

      const detected = solved.length > 0;
      const finalPlacements = detected
        ? solved
        : [buildManualFallbackPlacement(config, manual)];

      // Key frame lighting/skin-occlusion buffer strictly on monotonic upload ID (never JPEG header prefix)
      const photoKey = `photo:${uploadId}:${img.naturalWidth}x${img.naturalHeight}`;
      if (staticFrameProbeRef.current.key !== photoKey) {
        staticFrameProbeRef.current = {
          key: photoKey,
          buffer: sampleBackgroundFrameBuffer(
            img,
            img.naturalWidth,
            img.naturalHeight,
            false
          ),
        };
      }

      renderVtoFrame({
        canvas: canvasRef.current,
        backgroundSource: img,
        backgroundWidth: img.naturalWidth,
        backgroundHeight: img.naturalHeight,
        mirrorBackground: false,
        fitMode: "contain",
        placements: finalPlacements,
        assetImages: assetImagesRef.current,
        brightness: manual.brightness,
        frameBuffer: staticFrameProbeRef.current.buffer,
        autoLighting: manual.autoLighting ?? true,
      });

      updateTelemetrySafe({
        mode: "photo",
        trackingState: detected ? "landmarks-detected" : "manual-fallback",
        label: detected
          ? "Photo Mode · Landmarks Fitted (Browser-Local)"
          : detectorLoadFailed
            ? "Photo Mode · Tracker Model Unavailable — Manual Fit Active"
            : "Photo Mode · Landmarks Not Detected — Manual Positioning Active",
        hint: detected
          ? "Switch jewelry pieces or fine-tune with sliders without re-uploading. Your photo stays local."
          : detectorLoadFailed
            ? "Could not download the MediaPipe landmark model. Use the manual fit sliders below to position the piece."
            : "Could not reliably detect the required body landmarks in this photo. Adjust position manually or upload a clearer front-lit photo.",
      });
    },
    [updateTelemetrySafe]
  );

  useEffect(() => {
    if (mode !== "photo" || !uploadedPhotoRef.current || !vtoAssetConfig) return;
    let cancelled = false;
    void runPhotoRender(
      uploadedPhotoRef.current,
      vtoAssetConfig,
      photoUploadIdRef.current,
      () => cancelled
    );
    return () => {
      cancelled = true;
    };
  }, [mode, vtoAssetConfig, adjustment, resizeTick, runPhotoRender]);

  async function handlePhotoUpload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;

    setPhotoError(null);
    stopLiveCamera();

    try {
      const sanitizedImg = await loadSanitizedLocalPhoto(file);
      photoUploadIdRef.current += 1;
      uploadedPhotoRef.current = sanitizedImg;
      photoLandmarksRef.current = {};
      staticFrameProbeRef.current = { key: "", buffer: null };
      setHasUploadedPhoto(true);
      setMode("photo");
      setAdjustment((prev) => ({
        ...DEFAULT_VTO_ADJUSTMENT,
        selectedFinger: prev.selectedFinger,
      }));
    } catch (err) {
      setPhotoError(
        err instanceof Error ? err.message : "Could not process selected photo."
      );
    } finally {
      event.target.value = "";
    }
  }

  function handleRemovePhoto() {
    photoRenderSeqRef.current += 1;
    uploadedPhotoRef.current = null;
    photoLandmarksRef.current = {};
    staticFrameProbeRef.current = { key: "", buffer: null };
    setHasUploadedPhoto(false);
    setPhotoError(null);
    setAdjustment((prev) => ({
      ...DEFAULT_VTO_ADJUSTMENT,
      selectedFinger: prev.selectedFinger,
    }));
    setMode("model");
  }

  // MODE 3: Continuous Live WebRTC Camera + Singleton MediaPipe VIDEO Tracking
  // Only restarts when `mode` or `facingMode` changes — switching products or categories keeps the camera live!
  useEffect(() => {
    if (mode !== "camera") return;

    let cancelled = false;
    let rafId = 0;
    let faceDet: FaceLandmarker | null = null;
    let handDet: HandLandmarker | null = null;
    let poseDet: PoseLandmarker | null = null;
    let loadingFace = false;
    let loadingHand = false;
    let loadingPose = false;
    let failedFace = false;
    let failedHand = false;
    let failedPose = false;

    let lastInferenceMs = 0;
    let lastValidTimeMs = 0;
    let lastValidPlacements: VtoPlacementTransform[] = [];
    let lastActiveConfigKey = "";
    let lastProbeMs = 0;
    let liveFrameBuffer: SampledFrameBuffer | null = null;
    let actualMirrorSelfie = facingMode === "user";
    let trackCleanup: (() => void) | null = null;

    lightingTrackerRef.current.reset();
    const smootherMap = smootherMapRef.current;
    smootherMap.clear();

    const ensureDetectorsFor = (cat: VtoCategory) => {
      if (
        (cat === "earring" || cat === "necklace") &&
        !faceDet &&
        !loadingFace &&
        !failedFace
      ) {
        loadingFace = true;
        void getFaceLandmarker("VIDEO")
          .then((d) => {
            if (!cancelled) faceDet = d;
          })
          .catch(() => {
            failedFace = true;
            loadingFace = false;
          });
      }
      if (
        (cat === "necklace" || cat === "bracelet") &&
        !poseDet &&
        !loadingPose &&
        !failedPose
      ) {
        loadingPose = true;
        void getPoseLandmarker("VIDEO")
          .then((d) => {
            if (!cancelled) poseDet = d;
          })
          .catch(() => {
            failedPose = true;
            loadingPose = false;
          });
      }
      if (
        (cat === "ring" || cat === "bracelet") &&
        !handDet &&
        !loadingHand &&
        !failedHand
      ) {
        loadingHand = true;
        void getHandLandmarker("VIDEO")
          .then((d) => {
            if (!cancelled) handDet = d;
          })
          .catch(() => {
            failedHand = true;
            loadingHand = false;
          });
      }
    };

    async function bootLiveCamera() {
      updateTelemetrySafe({
        mode: "camera",
        trackingState: "loading-model",
        label: "Requesting Camera Permission & Initializing Tracker...",
        hint: "Allow camera access when prompted. Frames stay strictly inside your browser.",
      });

      try {
        const stream = await startCameraStream(facingMode);
        if (cancelled) {
          stopCameraStream(stream);
          return;
        }
        streamRef.current = stream;

        const video = videoRef.current;
        if (!video) {
          stopLiveCamera();
          return;
        }

        const primaryTrack = stream.getVideoTracks()[0];
        if (primaryTrack) {
          const detectedFacing = primaryTrack.getSettings().facingMode;
          if (detectedFacing === "user" || detectedFacing === "environment") {
            actualMirrorSelfie = detectedFacing === "user";
          } else {
            actualMirrorSelfie = facingMode === "user";
          }
          const handleTrackEnded = () => {
            if (!cancelled) {
              stopLiveCamera();
              updateTelemetrySafe({
                mode: "camera",
                trackingState: "camera-denied",
                label: "Camera Stream Disconnected",
                hint: "Your camera was disconnected or permission was revoked. Restart camera or switch to Studio Model.",
              });
            }
          };
          primaryTrack.addEventListener("ended", handleTrackEnded);
          trackCleanup = () =>
            primaryTrack.removeEventListener("ended", handleTrackEnded);
        }

        video.srcObject = stream;
        await video.play();

        if (vtoAssetConfigRef.current) {
          ensureDetectorsFor(vtoAssetConfigRef.current.jewelryType);
        }

        if (cancelled) return;

        const tick = (nowMs: number) => {
          if (cancelled || !videoRef.current || !canvasRef.current) return;
          const v = videoRef.current;
          const cfg = vtoAssetConfigRef.current;

          if (v.readyState >= 2 && v.videoWidth > 0 && v.videoHeight > 0 && cfg) {
            const configKey = `${cfg.productId}:${cfg.jewelryType}`;
            if (configKey !== lastActiveConfigKey) {
              lastActiveConfigKey = configKey;
              lastValidPlacements = [];
              lastValidTimeMs = 0;
              smootherMap.clear();
            }

            ensureDetectorsFor(cfg.jewelryType);
            const frameAspect = v.videoWidth / v.videoHeight;
            const rawManual = adjustmentRef.current;
            // Invert horizontal offset and rotation in solver space when preview is mirrored
            // so dragging sliders right/clockwise moves jewelry right/clockwise on screen.
            const solverManual: VtoManualAdjustment = actualMirrorSelfie
              ? {
                  ...rawManual,
                  offsetX: -rawManual.offsetX,
                  rotationDeg: -rawManual.rotationDeg,
                }
              : rawManual;

            const isReady =
              (cfg.jewelryType === "earring" && Boolean(faceDet)) ||
              (cfg.jewelryType === "necklace" && Boolean(faceDet || poseDet)) ||
              ((cfg.jewelryType === "ring" || cfg.jewelryType === "bracelet") &&
                Boolean(handDet));

            const requiredDetectorFailed =
              (cfg.jewelryType === "earring" && failedFace) ||
              (cfg.jewelryType === "necklace" && failedFace && failedPose) ||
              ((cfg.jewelryType === "ring" || cfg.jewelryType === "bracelet") &&
                failedHand);

            if (!isReady) {
              lastValidPlacements = [];
              lastValidTimeMs = 0;
              if (requiredDetectorFailed) {
                updateTelemetrySafe({
                  mode: "camera",
                  trackingState: "manual-fallback",
                  label: "Live Camera Active · Landmark Model Unavailable",
                  hint: "Could not download the MediaPipe tracker. Check your connection or switch to Studio Model / Upload Photo.",
                });
              } else {
                updateTelemetrySafe({
                  mode: "camera",
                  trackingState: "loading-model",
                  label: "Live Camera Active · Loading Landmark Model...",
                  hint: "First load caches the MediaPipe tracker in browser memory.",
                });
              }
            } else if (nowMs - lastInferenceMs >= 42) {
              lastInferenceMs = nowMs;
              const ts = getNextMonotonicVideoTimestamp(nowMs);

              let raw: VtoPlacementTransform[] = [];
              try {
                if (cfg.jewelryType === "earring" && faceDet) {
                  const res = faceDet.detectForVideo(v, ts);
                  if (res.faceLandmarks?.[0]) {
                    raw = solveEarringPlacements(
                      res.faceLandmarks[0],
                      cfg,
                      solverManual,
                      frameAspect
                    );
                  }
                } else if (cfg.jewelryType === "necklace") {
                  const poseRes = poseDet?.detectForVideo(v, ts);
                  const faceRes = faceDet?.detectForVideo(v, ts);
                  raw = solveNecklacePlacement(
                    {
                      poseLandmarks: poseRes?.landmarks?.[0],
                      faceLandmarks: faceRes?.faceLandmarks?.[0],
                    },
                    cfg,
                    solverManual,
                    frameAspect
                  );
                } else if (handDet) {
                  const handRes = handDet.detectForVideo(v, ts);
                  const primaryHand = handRes.landmarks?.[0];
                  if (primaryHand) {
                    if (cfg.jewelryType === "ring") {
                      raw = solveRingPlacement(
                        primaryHand,
                        cfg,
                        solverManual,
                        frameAspect
                      );
                    } else {
                      const poseRes = poseDet?.detectForVideo(v, ts);
                      raw = solveBraceletPlacement(
                        primaryHand,
                        cfg,
                        solverManual,
                        frameAspect,
                        poseRes?.landmarks?.[0]
                      );
                    }
                  }
                }
              } catch {
                raw = [];
              }

              if (raw.length > 0) {
                if (
                  lastValidTimeMs > 0 &&
                  nowMs - lastValidTimeMs > COAST_HOLD_MS + COAST_FADE_MS
                ) {
                  smootherMap.clear();
                }

                lastValidTimeMs = nowMs;
                lastValidPlacements = raw.map((item) => {
                  let smoother = smootherMap.get(item.id);
                  if (!smoother) {
                    smoother = new TransformSmoother();
                    smootherMap.set(item.id, smoother);
                  }
                  const s = smoother.smooth(item, nowMs);
                  return { ...item, ...s };
                });

                updateTelemetrySafe({
                  mode: "camera",
                  trackingState: "landmarks-detected",
                  label: "Live Camera · Tracking Active",
                  hint: "Switch jewelry items anytime without interrupting your live camera.",
                });
              } else {
                const elapsedLoss = nowMs - lastValidTimeMs;
                if (elapsedLoss > COAST_HOLD_MS + COAST_FADE_MS) {
                  lastValidPlacements = [];
                  smootherMap.clear();
                  const hint =
                    VTO_CATEGORIES.find((c) => c.id === cfg.jewelryType)
                      ?.cameraHint ?? "Center yourself in bright, even lighting.";
                  updateTelemetrySafe({
                    mode: "camera",
                    trackingState: "idle",
                    label: "Live Camera · Searching for Landmarks",
                    hint,
                  });
                } else if (elapsedLoss > COAST_HOLD_MS) {
                  updateTelemetrySafe({
                    mode: "camera",
                    trackingState: "coasting",
                    label: "Live Camera · Holding Position",
                    hint: "Keep your face, hand, or wrist in frame for continuous tracking.",
                  });
                }
              }
            }

            // Compute fade opacity smoothly if coasting after momentary occlusion
            let renderPlacements = lastValidPlacements;
            if (lastValidPlacements.length > 0 && lastValidTimeMs > 0) {
              const lossAge = nowMs - lastValidTimeMs;
              if (lossAge > COAST_HOLD_MS) {
                const fade = Math.max(
                  0,
                  1 - (lossAge - COAST_HOLD_MS) / COAST_FADE_MS
                );
                renderPlacements = lastValidPlacements.map((p) => ({
                  ...p,
                  opacity: p.opacity * fade,
                }));
              }
            }

            // Sample throttled low-res lighting & skin-boundary probe (~5Hz) for live scene adaptation
            if (!liveFrameBuffer || nowMs - lastProbeMs >= 180) {
              lastProbeMs = nowMs;
              liveFrameBuffer = sampleBackgroundFrameBuffer(
                v,
                v.videoWidth,
                v.videoHeight,
                actualMirrorSelfie
              );
            }

            const focusPlacement = renderPlacements[0];
            const focusX = focusPlacement
              ? actualMirrorSelfie
                ? 1 - focusPlacement.x
                : focusPlacement.x
              : 0.5;
            const focusY = focusPlacement ? focusPlacement.y : 0.5;
            const smoothedLighting = lightingTrackerRef.current.update(
              liveFrameBuffer,
              focusX,
              focusY,
              nowMs
            );

            renderVtoFrame({
              canvas: canvasRef.current,
              backgroundSource: v,
              backgroundWidth: v.videoWidth,
              backgroundHeight: v.videoHeight,
              mirrorBackground: actualMirrorSelfie,
              fitMode: "cover",
              placements: renderPlacements,
              assetImages: assetImagesRef.current,
              brightness: rawManual.brightness,
              frameBuffer: liveFrameBuffer,
              lightingOverride: smoothedLighting,
              autoLighting: rawManual.autoLighting ?? true,
            });
          }

          rafId = requestAnimationFrame(tick);
        };

        rafId = requestAnimationFrame(tick);
      } catch (err) {
        if (!cancelled) {
          stopLiveCamera();
          updateTelemetrySafe({
            mode: "camera",
            trackingState: "camera-denied",
            label: "Camera Permission Unavailable",
            hint:
              err instanceof Error
                ? err.message
                : "Grant camera access or switch to Studio Model / Upload Photo.",
          });
        }
      }
    }

    void bootLiveCamera();

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      trackCleanup?.();
      stopLiveCamera();
    };
  }, [mode, facingMode, stopLiveCamera, updateTelemetrySafe]);

  function handleResetPreview() {
    setAdjustment(DEFAULT_VTO_ADJUSTMENT);
    setPhotoError(null);
    if (mode === "camera") {
      stopLiveCamera();
    }
    setMode("model");
  }

  function handleStopCamera() {
    stopLiveCamera();
    setMode("model");
  }

  async function handleDownloadSnapshot() {
    if (!canvasRef.current || !downloadConsent || !selectedProduct) return;
    const saved = await exportCanvasSnapshot(
      canvasRef.current,
      `kasera-tryon-${selectedProduct.slug}.png`
    );
    if (!saved) {
      setPhotoError("Unable to export snapshot image in this browser.");
    }
  }

  const stock = selectedVariant ? getAvailableStock(selectedVariant) : 0;

  // Shared Fit & Lighting Controls block (used inline on desktop and inside Sheet on mobile)
  const fitAdjustmentsPanel = (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <p className="inline-flex items-center gap-2 text-xs font-semibold tracking-[0.16em] text-obsidian uppercase">
          <Sliders className="size-4 text-gold-deep" aria-hidden="true" />
          Fit &amp; Lighting Fine-Tuning
        </p>
        <button
          type="button"
          onClick={() =>
            setAdjustment((prev) => ({
              ...DEFAULT_VTO_ADJUSTMENT,
              selectedFinger: prev.selectedFinger,
            }))
          }
          className="text-xs font-medium text-taupe underline-offset-4 hover:text-obsidian hover:underline"
        >
          Reset Sliders
        </button>
      </div>

      {activeCategory === "ring" ? (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-taupe">Finger:</span>
          {FINGERS.map((f) => (
            <button
              key={f.id}
              type="button"
              aria-pressed={adjustment.selectedFinger === f.id}
              onClick={() =>
                setAdjustment((prev) => ({ ...prev, selectedFinger: f.id }))
              }
              className={`rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors ${
                adjustment.selectedFinger === f.id
                  ? "border-gold bg-champagne text-obsidian"
                  : "border-sand bg-ivory text-taupe hover:text-obsidian"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <div className="flex justify-between text-xs">
            <Label className="text-xs text-taupe">Horizontal (X)</Label>
            <span className="font-mono text-obsidian">
              {Math.round(adjustment.offsetX * 100)}%
            </span>
          </div>
          <Slider
            aria-label="Horizontal position"
            value={[adjustment.offsetX]}
            min={-0.2}
            max={0.2}
            step={0.005}
            onValueChange={([v]) =>
              setAdjustment((prev) => ({ ...prev, offsetX: v ?? 0 }))
            }
          />
        </div>

        <div className="space-y-2">
          <div className="flex justify-between text-xs">
            <Label className="text-xs text-taupe">Vertical (Y)</Label>
            <span className="font-mono text-obsidian">
              {Math.round(adjustment.offsetY * 100)}%
            </span>
          </div>
          <Slider
            aria-label="Vertical position"
            value={[adjustment.offsetY]}
            min={-0.2}
            max={0.2}
            step={0.005}
            onValueChange={([v]) =>
              setAdjustment((prev) => ({ ...prev, offsetY: v ?? 0 }))
            }
          />
        </div>

        <div className="space-y-2">
          <div className="flex justify-between text-xs">
            <Label className="text-xs text-taupe">Scale / Size</Label>
            <span className="font-mono text-obsidian">
              {Math.round(adjustment.scaleMultiplier * 100)}%
            </span>
          </div>
          <Slider
            aria-label="Jewelry scale"
            value={[adjustment.scaleMultiplier]}
            min={0.6}
            max={1.6}
            step={0.02}
            onValueChange={([v]) =>
              setAdjustment((prev) => ({
                ...prev,
                scaleMultiplier: v ?? 1,
              }))
            }
          />
        </div>

        <div className="space-y-2">
          <div className="flex justify-between text-xs">
            <Label className="text-xs text-taupe">Rotation &amp; Light</Label>
            <span className="font-mono text-obsidian">
              {adjustment.rotationDeg}° · {Math.round(adjustment.brightness * 100)}%
            </span>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Slider
              aria-label="Rotation angle"
              value={[adjustment.rotationDeg]}
              min={-40}
              max={40}
              step={1}
              onValueChange={([v]) =>
                setAdjustment((prev) => ({ ...prev, rotationDeg: v ?? 0 }))
              }
            />
            <Slider
              aria-label="Lighting brightness"
              value={[adjustment.brightness]}
              min={0.8}
              max={1.25}
              step={0.02}
              onValueChange={([v]) =>
                setAdjustment((prev) => ({ ...prev, brightness: v ?? 1 }))
              }
            />
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-sand/70 pt-3">
        <label className="flex cursor-pointer items-center gap-2.5 text-xs text-obsidian">
          <Checkbox
            checked={adjustment.autoLighting ?? true}
            onCheckedChange={(checked) =>
              setAdjustment((prev) => ({
                ...prev,
                autoLighting: Boolean(checked),
              }))
            }
          />
          <span>
            Auto Scene Lighting &amp; Skin Shadows{" "}
            <span className="text-taupe">(matches ambient exposure &amp; light angle)</span>
          </span>
        </label>
      </div>

      <div className="flex flex-col justify-between gap-3 border-t border-sand pt-4 sm:flex-row sm:items-center">
        <label className="flex cursor-pointer items-center gap-2.5 text-xs text-taupe">
          <Checkbox
            checked={downloadConsent}
            onCheckedChange={(checked) => setDownloadConsent(Boolean(checked))}
          />
          <span>I consent to download this local preview image</span>
        </label>

        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={
            !downloadConsent ||
            !selectedProduct ||
            telemetry.trackingState === "camera-denied" ||
            telemetry.trackingState === "loading-model"
          }
          onClick={handleDownloadSnapshot}
          className="border-gold/70 bg-ivory text-xs text-obsidian hover:bg-champagne disabled:opacity-45"
        >
          <Download className="mr-1.5 size-3.5" aria-hidden="true" />
          Download Preview
        </Button>
      </div>
    </div>
  );

  if (vtoProducts.length === 0) {
    return (
      <div className="rounded-md border border-sand bg-alabaster px-6 py-16 text-center sm:py-20">
        <span className="mx-auto mb-4 flex size-14 items-center justify-center rounded-full border border-sand bg-champagne/70 text-gold-deep">
          <Sparkles className="size-6" aria-hidden="true" />
        </span>
        <h2 className="font-serif text-fluid-h2 font-medium text-obsidian">
          Virtual Try-On Pieces Are Being Prepared
        </h2>
        <p className="mx-auto mt-2 max-w-lg text-sm leading-relaxed text-taupe sm:text-base">
          There are currently no try-on calibrated pieces active in this
          catalog. Explore our full fine jewelry collection or open the
          split-screen viewer.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Button
            asChild
            className="bg-obsidian text-ivory hover:bg-obsidian/90"
          >
            <Link href="/shop">Explore Shop</Link>
          </Button>
          <Button
            asChild
            variant="outline"
            className="border-gold/70 bg-ivory text-obsidian hover:bg-champagne"
          >
            <Link href="/viewer">Open Split Viewer</Link>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,58%)_minmax(0,42%)] lg:items-start xl:grid-cols-[minmax(0,60%)_minmax(0,40%)] xl:gap-8">
      {/* LEFT / PRIMARY PREVIEW STAGE */}
      <div className="min-w-0 space-y-4">
        {/* Top Mode & Camera Control Toolbar — placed cleanly ABOVE canvas so it never obscures the face/jewelry */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-sand bg-alabaster p-2.5 sm:p-3">
          <div
            role="group"
            aria-label="Try-on preview mode"
            className="flex flex-wrap items-center gap-1.5 sm:gap-2"
          >
            <Button
              type="button"
              size="sm"
              aria-pressed={mode === "model"}
              variant={mode === "model" ? "default" : "outline"}
              onClick={() => {
                stopLiveCamera();
                setMode("model");
              }}
              className={`h-9 px-3 text-xs sm:h-10 sm:px-3.5 sm:text-sm ${
                mode === "model"
                  ? "bg-obsidian text-ivory hover:bg-obsidian/90"
                  : "border-sand bg-ivory text-obsidian hover:bg-champagne"
              }`}
            >
              <User className="mr-1.5 size-4" aria-hidden="true" />
              Studio Model
            </Button>

            <Button
              type="button"
              size="sm"
              aria-pressed={mode === "photo"}
              variant={mode === "photo" ? "default" : "outline"}
              onClick={() => fileInputRef.current?.click()}
              className={`h-9 px-3 text-xs sm:h-10 sm:px-3.5 sm:text-sm ${
                mode === "photo"
                  ? "bg-obsidian text-ivory hover:bg-obsidian/90"
                  : "border-sand bg-ivory text-obsidian hover:bg-champagne"
              }`}
            >
              <Upload className="mr-1.5 size-4" aria-hidden="true" />
              {hasUploadedPhoto && mode === "photo"
                ? "Change Photo"
                : "Upload Photo"}
            </Button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handlePhotoUpload}
              className="hidden"
              aria-label="Upload personal photo for local browser try-on"
            />

            {mode === "camera" ? (
              <Button
                type="button"
                size="sm"
                aria-pressed={true}
                variant="destructive"
                onClick={handleStopCamera}
                className="h-9 px-3 text-xs sm:h-10 sm:px-3.5 sm:text-sm"
              >
                <CameraOff className="mr-1.5 size-4" aria-hidden="true" />
                Stop Camera
              </Button>
            ) : (
              <Button
                type="button"
                size="sm"
                aria-pressed={false}
                variant="outline"
                onClick={() => setMode("camera")}
                className="h-9 border-gold/70 bg-champagne/50 px-3 text-xs text-obsidian hover:bg-champagne sm:h-10 sm:px-3.5 sm:text-sm"
              >
                <Camera className="mr-1.5 size-4 text-gold-deep" aria-hidden="true" />
                Live Camera
              </Button>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            {mode === "camera" ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  setFacingMode((m) => (m === "user" ? "environment" : "user"))
                }
                className="h-9 border-sand bg-ivory px-2.5 text-xs text-obsidian sm:h-10 sm:px-3"
              >
                <RefreshCw className="mr-1.5 size-3.5" aria-hidden="true" />
                Flip
              </Button>
            ) : null}

            {mode === "photo" && hasUploadedPhoto ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleRemovePhoto}
                className="h-9 border-sand bg-ivory px-2.5 text-xs text-burgundy hover:bg-burgundy/5 sm:h-10 sm:px-3"
              >
                <Trash2 className="mr-1.5 size-3.5" aria-hidden="true" />
                Remove Photo
              </Button>
            ) : null}

            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleResetPreview}
              className="h-9 px-2.5 text-xs text-taupe hover:bg-champagne hover:text-obsidian sm:h-10"
            >
              <RotateCcw className="mr-1 size-3.5" aria-hidden="true" />
              Reset
            </Button>
          </div>
        </div>

        {/* Visually hidden but layout-active video element so iOS Safari/WebKit decodes live camera frames */}
        <video
          ref={videoRef}
          playsInline
          muted
          className="pointer-events-none fixed top-0 left-0 h-px w-px opacity-0"
          aria-hidden="true"
        />

        {/* Responsive Portrait / Landscape Try-On Stage */}
        <div
          ref={stageContainerRef}
          className={`relative mx-auto w-full overflow-hidden rounded-md border border-sand bg-champagne/50 ${
            mode === "camera"
              ? "aspect-[3/4] max-h-[68svh] sm:aspect-[4/3] lg:max-h-[720px]"
              : "aspect-[3/4] max-h-[68svh] lg:max-h-[760px]"
          }`}
        >
          <canvas
            ref={canvasRef}
            className="size-full block"
            aria-label="Virtual Try-On interactive preview canvas"
          />

          {/* Empty Category / Missing Studio Model Overlay */}
          {mode === "model" && (!selectedProduct || !activeModel) ? (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-ivory/94 p-6 text-center backdrop-blur-sm">
              <Sparkles className="mb-3 size-8 text-gold-deep" aria-hidden="true" />
              <p className="font-serif text-xl font-medium text-obsidian sm:text-2xl">
                {!selectedProduct
                  ? `No ${activeCategoryMeta?.label ?? "Jewelry"} Try-On Pieces Available`
                  : "Studio Model Unavailable"}
              </p>
              <p className="mt-2 max-w-sm text-sm text-taupe">
                {!selectedProduct
                  ? "Choose another jewelry category to preview calibrated pieces in the studio."
                  : "Switch to Upload Photo or Live Camera to try on this piece locally."}
              </p>
            </div>
          ) : null}

          {/* Camera Permission Fallback Overlay */}
          {telemetry.trackingState === "camera-denied" ? (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-ivory/94 p-6 text-center backdrop-blur-sm">
              <Camera className="mb-3 size-8 text-gold-deep" aria-hidden="true" />
              <p className="font-serif text-xl font-medium text-obsidian sm:text-2xl">
                Camera Access Not Active
              </p>
              <p className="mt-2 max-w-sm text-sm text-taupe">
                {telemetry.hint}
              </p>
              <div className="mt-5 flex flex-wrap justify-center gap-2.5">
                <Button
                  type="button"
                  size="sm"
                  onClick={() => setMode("model")}
                  className="bg-obsidian text-ivory"
                >
                  Use Studio Model
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => fileInputRef.current?.click()}
                  className="border-gold bg-alabaster text-obsidian"
                >
                  Upload Photo Instead
                </Button>
              </div>
            </div>
          ) : null}
        </div>

        {/* Non-Obscuring Tracking Status & Guidance Bar */}
        <div className="flex flex-col gap-2 rounded-md border border-sand bg-alabaster px-3.5 py-2.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <Badge
              variant="outline"
              className={`px-2.5 py-0.5 text-xs font-medium ${
                telemetry.trackingState === "landmarks-detected"
                  ? "border-emerald/40 bg-emerald/10 text-emerald"
                  : telemetry.trackingState === "manual-fallback" ||
                      telemetry.trackingState === "camera-denied"
                    ? "border-amber/50 bg-amber/10 text-amber"
                    : "border-gold/60 bg-champagne/60 text-obsidian"
              }`}
            >
              <Sparkles
                className="mr-1.5 size-3.5 shrink-0"
                aria-hidden="true"
              />
              {telemetry.label}
            </Badge>
          </div>
          <p className="flex items-center gap-1.5 text-xs text-taupe">
            <Info className="size-3.5 shrink-0 text-gold-deep" aria-hidden="true" />
            <span>{telemetry.hint ?? activeCategoryMeta?.cameraHint ?? ""}</span>
          </p>
        </div>

        {photoError ? (
          <p
            role="alert"
            className="rounded-md border border-burgundy/40 bg-burgundy/5 px-4 py-2.5 text-xs font-medium text-burgundy"
          >
            {photoError}
          </p>
        ) : null}

        {/* MOBILE QUICK CONTROLS: Horizontal Category Toolbar + Quick Piece Strip + Bottom Sheet */}
        <div className="space-y-3 rounded-md border border-sand bg-alabaster p-3.5 lg:hidden">
          <div
            role="group"
            aria-label="Jewelry categories"
            className="flex gap-2 overflow-x-auto pb-1"
          >
            {VTO_CATEGORIES.map((cat) => {
              const active = activeCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => handleCategoryChange(cat.id)}
                  className={`shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-medium tracking-wider uppercase transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold ${
                    active
                      ? "border-obsidian bg-obsidian text-ivory"
                      : "border-sand bg-ivory text-taupe hover:border-gold hover:text-obsidian"
                  }`}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>

          {activeCategory === "ring" ? (
            <div
              role="group"
              aria-label="Select finger"
              className="flex items-center gap-1.5 overflow-x-auto pb-0.5"
            >
              <span className="shrink-0 text-xs font-medium text-taupe">
                Finger:
              </span>
              {FINGERS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  aria-pressed={adjustment.selectedFinger === f.id}
                  onClick={() =>
                    setAdjustment((prev) => ({ ...prev, selectedFinger: f.id }))
                  }
                  className={`shrink-0 rounded-full border px-3 py-1 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold ${
                    adjustment.selectedFinger === f.id
                      ? "border-gold bg-champagne font-medium text-obsidian"
                      : "border-sand bg-ivory text-taupe"
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          ) : null}

          {/* Horizontal Quick-Pick Product Strip */}
          {categoryProducts.length === 0 ? (
            <p className="rounded-md border border-sand bg-ivory px-3.5 py-3 text-xs text-taupe">
              No Virtual Try-On pieces available in this category yet. Select
              another category above.
            </p>
          ) : (
            <div className="flex gap-2.5 overflow-x-auto pb-1">
              {categoryProducts.map((product) => {
                const isSelected = product.id === selectedProduct?.id;
                const img =
                  product.images.find((i) => i.isPrimary)?.url ??
                  product.images[0]?.url ??
                  "/images/prod-ring-solitaire.jpg";
                return (
                  <button
                    key={product.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => handleSelectProduct(product)}
                    className={`flex w-36 shrink-0 flex-col overflow-hidden rounded-md border text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold ${
                      isSelected
                        ? "border-gold bg-champagne/60 ring-2 ring-gold/40"
                        : "border-sand bg-ivory"
                    }`}
                  >
                    <div className="relative aspect-square w-full bg-champagne/40">
                      <Image
                        src={img}
                        alt={product.name}
                        fill
                        sizes="144px"
                        className="object-cover"
                      />
                    </div>
                    <div className="p-2">
                      <p className="line-clamp-1 font-serif text-sm font-medium text-obsidian">
                        {product.name}
                      </p>
                      <p className="price-php text-xs font-semibold text-obsidian">
                        {formatPhpFromCentavos(product.basePriceCentavos, {
                          trimZeroCentavos: true,
                        })}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          <div className="flex items-center gap-2 pt-1">
            <Sheet
              open={mobileControlsOpen}
              onOpenChange={setMobileControlsOpen}
            >
              <SheetTrigger asChild>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-10 border-sand bg-ivory px-3 text-xs text-obsidian"
                >
                  <Sliders className="mr-1.5 size-3.5 text-gold-deep" aria-hidden="true" />
                  Fit &amp; Options
                </Button>
              </SheetTrigger>
              <SheetContent
                side="bottom"
                className="max-h-[82svh] overflow-y-auto border-t border-sand bg-ivory px-5 pb-6"
              >
                <SheetHeader className="text-left">
                  <SheetTitle className="font-serif text-xl text-obsidian">
                    Fit Adjustments &amp; Model Options
                  </SheetTitle>
                  <SheetDescription className="text-xs text-taupe">
                    Fine-tune alignment, switch models, or download a consented preview.
                  </SheetDescription>
                </SheetHeader>

                <div className="mt-4 space-y-5">
                  {mode === "model" && categoryModels.length > 1 ? (
                    <div className="space-y-2">
                      <p className="text-xs font-semibold tracking-wider text-obsidian uppercase">
                        Switch Studio Model
                      </p>
                      <div
                        role="group"
                        aria-label="Switch studio model"
                        className="flex flex-wrap gap-2"
                      >
                        {categoryModels.map((m) => (
                          <button
                            key={m.id}
                            type="button"
                            aria-pressed={activeModel?.id === m.id}
                            onClick={() => setSelectedModelId(m.id)}
                            className={`rounded-full border px-3.5 py-1.5 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold ${
                              activeModel?.id === m.id
                                ? "border-gold bg-champagne font-medium text-obsidian"
                                : "border-sand bg-alabaster text-taupe"
                            }`}
                          >
                            {m.name}
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : null}

                  {fitAdjustmentsPanel}
                </div>
              </SheetContent>
            </Sheet>

            {selectedProduct ? (
              <Button
                type="button"
                size="sm"
                disabled={!selectedVariant || stock <= 0}
                onClick={() => {
                  if (selectedVariant) {
                    addToCart(selectedProduct, selectedVariant, 1);
                  }
                }}
                className="h-10 flex-1 bg-obsidian text-xs font-medium tracking-[0.12em] text-ivory uppercase hover:bg-obsidian/90"
              >
                <ShoppingBag className="mr-1.5 size-4" aria-hidden="true" />
                Add to Bag
              </Button>
            ) : null}
          </div>
        </div>

        {/* Studio Model Switcher (Desktop Mode 1) */}
        {mode === "model" && categoryModels.length > 1 ? (
          <div
            role="group"
            aria-label="Switch studio model"
            className="hidden flex-wrap items-center gap-2 rounded-md border border-sand bg-alabaster p-3.5 lg:flex"
          >
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-taupe">
              <ImageIcon
                className="size-4 text-gold-deep"
                aria-hidden="true"
              />
              Switch Studio Model:
            </span>
            {categoryModels.map((m) => (
              <button
                key={m.id}
                type="button"
                aria-pressed={activeModel?.id === m.id}
                onClick={() => setSelectedModelId(m.id)}
                className={`rounded-full border px-3.5 py-1.5 text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold ${
                  activeModel?.id === m.id
                    ? "border-gold bg-champagne font-medium text-obsidian"
                    : "border-sand bg-ivory text-taupe hover:border-gold/70 hover:text-obsidian"
                }`}
              >
                {m.name}
              </button>
            ))}
          </div>
        ) : null}

        {/* Desktop Manual Fine-Tuning Adjustments + Consented Snapshot Download */}
        <div className="hidden rounded-md border border-sand bg-alabaster p-5 lg:block">
          {fitAdjustmentsPanel}
        </div>

        {/* Privacy Notice */}
        <p className="flex items-start gap-2.5 rounded-md border border-sand bg-champagne/40 p-3.5 text-xs leading-relaxed text-taupe">
          <ShieldCheck
            className="mt-0.5 size-4 shrink-0 text-gold-deep"
            aria-hidden="true"
          />
          <span>
            <strong className="text-obsidian">Privacy-First Try-On:</strong>{" "}
            Uploaded photographs and live camera feeds run 100% locally inside
            your browser using MediaPipe. No personal photos or video frames are
            ever uploaded to or stored on our servers.
          </span>
        </p>
      </div>

      {/* RIGHT CATALOG PANEL (Desktop prominent panel; also accessible below on mobile for full details & variants) */}
      <div className="min-w-0 space-y-5 rounded-md border border-sand bg-alabaster p-4 sm:p-6 lg:sticky lg:top-28">
        <div className="hidden lg:block">
          <p className="text-xs font-semibold tracking-[0.18em] text-gold-deep uppercase">
            1. Select Jewelry Category
          </p>
          <div
            role="group"
            aria-label="Select jewelry category"
            className="mt-3 grid grid-cols-2 gap-2.5"
          >
            {VTO_CATEGORIES.map((cat) => {
              const active = activeCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => handleCategoryChange(cat.id)}
                  className={`rounded-md border px-3.5 py-2.5 text-sm font-medium tracking-wider uppercase transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold ${
                    active
                      ? "border-obsidian bg-obsidian text-ivory"
                      : "border-sand bg-ivory text-taupe hover:border-gold hover:text-obsidian"
                  }`}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="hidden lg:block">
          <p className="text-xs font-semibold tracking-[0.18em] text-gold-deep uppercase">
            2. Choose Piece to Equip ({categoryProducts.length})
          </p>
          {categoryProducts.length === 0 ? (
            <div className="mt-3 rounded-md border border-sand bg-ivory p-5 text-center text-sm text-taupe">
              No try-on calibrated pieces are currently active in this category.
            </div>
          ) : (
            <div className="mt-3 grid max-h-88 grid-cols-2 gap-3.5 overflow-y-auto pr-1">
              {categoryProducts.map((product) => {
                const isSelected = product.id === selectedProduct?.id;
                const img =
                  product.images.find((i) => i.isPrimary)?.url ??
                  product.images[0]?.url ??
                  "/images/prod-ring-solitaire.jpg";
                return (
                  <button
                    key={product.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => handleSelectProduct(product)}
                    className={`flex flex-col overflow-hidden rounded-md border text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold ${
                      isSelected
                        ? "border-gold bg-champagne/55 ring-2 ring-gold/40"
                        : "border-sand bg-ivory hover:border-gold/70"
                    }`}
                  >
                    <div className="relative aspect-square w-full bg-champagne/40">
                      <Image
                        src={img}
                        alt={product.name}
                        fill
                        sizes="220px"
                        className="object-cover"
                      />
                      {isSelected ? (
                        <span className="absolute top-2 left-2 rounded-full bg-obsidian/90 px-2.5 py-0.5 text-[11px] font-medium tracking-wider text-ivory uppercase">
                          Equipped
                        </span>
                      ) : null}
                    </div>
                    <div className="p-3">
                      <p className="line-clamp-2 font-serif text-base leading-snug font-medium text-obsidian">
                        {product.name}
                      </p>
                      <p className="price-php mt-1 text-sm font-semibold text-obsidian">
                        {formatPhpFromCentavos(product.basePriceCentavos, {
                          trimZeroCentavos: true,
                        })}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Selected Jewelry Details, Variants & Direct Add to Bag */}
        {selectedProduct ? (
          <div className="space-y-4 lg:border-t lg:border-sand lg:pt-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <p className="text-xs font-medium tracking-[0.16em] text-gold-deep uppercase">
                  Currently Equipped
                </p>
                <h2 className="mt-1 font-serif text-xl leading-snug font-medium text-obsidian sm:text-2xl">
                  {selectedProduct.name}
                </h2>
                <p className="mt-1 text-xs text-taupe sm:text-sm">
                  {selectedProduct.materialSummary} · {selectedProduct.gemstoneSummary}
                </p>
                {vtoAssetConfig?.physicalHeightMm ? (
                  <p className="mt-1.5 inline-flex items-center rounded-full border border-gold/40 bg-champagne/60 px-2.5 py-0.5 text-[11px] font-medium text-obsidian">
                    True-to-Size Scale · {vtoAssetConfig.physicalHeightMm} mm{" "}
                    {vtoAssetConfig.earringStyle === "hoop"
                      ? "outer diameter"
                      : "drop length"}
                  </p>
                ) : vtoAssetConfig?.physicalWidthMm ? (
                  <p className="mt-1.5 inline-flex items-center rounded-full border border-gold/40 bg-champagne/60 px-2.5 py-0.5 text-[11px] font-medium text-obsidian">
                    True-to-Size Scale · {vtoAssetConfig.physicalWidthMm} mm{" "}
                    {vtoAssetConfig.jewelryType === "bracelet"
                      ? "wrist span"
                      : vtoAssetConfig.jewelryType === "ring"
                        ? "band width"
                        : "drape width"}
                  </p>
                ) : null}
              </div>
              <p className="price-php shrink-0 text-lg font-semibold text-obsidian sm:text-xl">
                {formatPhpFromCentavos(
                  selectedVariant?.priceCentavos ??
                    selectedProduct.basePriceCentavos
                )}
              </p>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold tracking-[0.14em] text-obsidian uppercase">
                Select Variation
              </p>
              <div
                role="group"
                aria-label="Select variation"
                className="flex flex-wrap gap-2"
              >
                {selectedProduct.variants.map((variant) => (
                  <button
                    key={variant.id}
                    type="button"
                    aria-pressed={variant.id === selectedVariant?.id}
                    onClick={() => setSelectedVariantId(variant.id)}
                    className={`rounded-md border px-3 py-1.5 text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold sm:text-sm ${
                      variant.id === selectedVariant?.id
                        ? "border-gold bg-champagne font-medium text-obsidian"
                        : "border-sand bg-ivory text-taupe hover:text-obsidian"
                    }`}
                  >
                    {variant.title}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-2.5 pt-1">
              <Button
                type="button"
                size="lg"
                disabled={!selectedVariant || stock <= 0}
                onClick={() => {
                  if (selectedVariant) {
                    addToCart(selectedProduct, selectedVariant, 1);
                  }
                }}
                className="h-12 w-full bg-obsidian text-xs font-medium tracking-[0.15em] text-ivory uppercase hover:bg-obsidian/90 sm:text-sm"
              >
                <ShoppingBag className="mr-2 size-4" aria-hidden="true" />
                {stock > 0
                  ? "Add Equipped Piece to Cart"
                  : "Currently Sold Out"}
              </Button>

              <Button
                asChild
                variant="outline"
                className="h-11 w-full border-sand bg-ivory text-xs text-obsidian hover:bg-champagne sm:text-sm"
              >
                <Link href={`/products/${selectedProduct.slug}`}>
                  View Full Specifications &amp; Reviews
                </Link>
              </Button>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
