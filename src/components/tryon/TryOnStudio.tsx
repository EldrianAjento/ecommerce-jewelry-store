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
  Download,
  Image as ImageIcon,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  ShoppingBag,
  Sliders,
  Sparkles,
  Upload,
  User,
} from "lucide-react";
import { useStore } from "@/components/providers/StoreProvider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { formatPhpFromCentavos } from "@/lib/money";
import {
  loadSanitizedLocalPhoto,
  startCameraStream,
  stopCameraStream,
} from "@/lib/vto/camera";
import {
  createFaceLandmarker,
  createHandLandmarker,
  createPoseLandmarker,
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
  DEFAULT_VTO_ADJUSTMENT,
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

const VTO_CATEGORIES: Array<{ id: VtoCategory; label: string }> = [
  { id: "earring", label: "Earrings" },
  { id: "necklace", label: "Necklaces" },
  { id: "ring", label: "Rings" },
  { id: "bracelet", label: "Bracelets" },
];

const FINGERS: Array<{ id: RingFinger; label: string }> = [
  { id: "ring", label: "Ring" },
  { id: "middle", label: "Middle" },
  { id: "index", label: "Index" },
  { id: "pinky", label: "Pinky" },
];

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
  const [adjustment, setAdjustment] = useState<VtoManualAdjustment>(
    DEFAULT_VTO_ADJUSTMENT
  );
  const [facingMode, setFacingMode] = useState<"user" | "environment">("user");
  const [downloadConsent, setDownloadConsent] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [telemetry, setTelemetry] = useState<VtoTrackingTelemetry>({
    mode: "model",
    trackingState: "preset-anchors",
    label: "Studio Model Preview · Calibrated Anatomical Anchors",
  });

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const uploadedPhotoRef = useRef<HTMLImageElement | null>(null);
  const photoDetectedPlacementsRef = useRef<VtoPlacementTransform[] | null>(null);
  const smootherMapRef = useRef<Map<string, TransformSmoother>>(new Map());
  const adjustmentRef = useRef(adjustment);
  useEffect(() => {
    adjustmentRef.current = adjustment;
  }, [adjustment]);

  const categoryProducts = useMemo(
    () =>
      vtoProducts.filter((p) => p.vtoConfig?.jewelryType === activeCategory),
    [vtoProducts, activeCategory]
  );

  const selectedProduct =
    vtoProducts.find((p) => p.id === selectedProductId) ??
    categoryProducts[0] ??
    vtoProducts[0];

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

  const vtoAssetConfig: VtoAssetConfig | null = useMemo(() => {
    const cfg = selectedProduct?.vtoConfig;
    if (!cfg) return null;
    return {
      jewelryType: cfg.jewelryType,
      primaryAssetUrl: cfg.assetUrl,
      secondaryAssetUrl: cfg.secondaryAssetUrl ?? null,
      anchorX: cfg.anchorX,
      anchorY: cfg.anchorY,
      defaultScale: cfg.defaultScale,
      physicalWidthMm: cfg.physicalWidthMm,
      rotationOffsetDeg: cfg.rotationOffsetDeg,
      offsetXNorm: cfg.offsetXNorm,
      offsetYNorm: cfg.offsetYNorm,
      bilateralMode: cfg.bilateralMode,
      necklaceDropRatio: cfg.necklaceDropRatio,
      defaultFinger: cfg.defaultFinger,
    };
  }, [selectedProduct]);

  const stopLiveCamera = useCallback(() => {
    stopCameraStream(streamRef.current);
    streamRef.current = null;
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  // Ensure camera shuts down on tab hide or unmount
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

  // Helper to select a jewelry category & switch default piece + model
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
    setAdjustment(DEFAULT_VTO_ADJUSTMENT);
    photoDetectedPlacementsRef.current = null;
    // Choose rear camera default for hand/wrist if user switches later, selfie for face
    setFacingMode(cat === "ring" || cat === "bracelet" ? "environment" : "user");
  }

  function handleSelectProduct(product: CatalogProduct) {
    setSelectedProductId(product.id);
    const defVar =
      product.variants.find((v) => v.isDefault) ?? product.variants[0];
    setSelectedVariantId(defVar?.id ?? "");
    if (product.vtoConfig && product.vtoConfig.jewelryType !== activeCategory) {
      setActiveCategory(product.vtoConfig.jewelryType);
    }
    setAdjustment((prev) => ({
      ...DEFAULT_VTO_ADJUSTMENT,
      selectedFinger: prev.selectedFinger,
    }));
  }

  // MODE 1: Studio Model Preview Rendering
  useEffect(() => {
    if (mode !== "model" || !activeModel || !vtoAssetConfig || !canvasRef.current) {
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
        const assets = new Map<string, HTMLImageElement>([
          [vtoAssetConfig.primaryAssetUrl, primaryAsset],
        ]);
        if (vtoAssetConfig.secondaryAssetUrl) {
          const sec = await loadCorsImage(vtoAssetConfig.secondaryAssetUrl);
          assets.set(vtoAssetConfig.secondaryAssetUrl, sec);
        }

        if (cancelled || !canvasRef.current) return;

        const placements = solvePresetModelPlacements(
          activeModel.anchors,
          vtoAssetConfig,
          adjustment
        );

        renderVtoFrame({
          canvas: canvasRef.current,
          backgroundSource: bgImg,
          backgroundWidth: bgImg.naturalWidth,
          backgroundHeight: bgImg.naturalHeight,
          mirrorBackground: false,
          placements,
          assetImages: assets,
          brightness: adjustment.brightness,
        });

        setTelemetry({
          mode: "model",
          trackingState: "preset-anchors",
          label: "Studio Model Preview · Calibrated Anatomical Anchors",
          hint: "Use fine-tuning sliders below to preview fit preferences.",
        });
      } catch {
        // Non-fatal image load cancellation
      }
    }

    void drawModelMode();
    return () => {
      cancelled = true;
    };
  }, [mode, activeModel, vtoAssetConfig, adjustment]);

  // MODE 2: Client-Side Uploaded Photo Rendering + MediaPipe IMAGE Detection
  const runPhotoRender = useCallback(
    async (img: HTMLImageElement, detectFresh: boolean) => {
      if (!vtoAssetConfig || !canvasRef.current) return;

      const primaryAsset = await loadCorsImage(vtoAssetConfig.primaryAssetUrl);
      const assets = new Map<string, HTMLImageElement>([
        [vtoAssetConfig.primaryAssetUrl, primaryAsset],
      ]);

      let placements: VtoPlacementTransform[] = [];

      if (detectFresh) {
        setTelemetry({
          mode: "photo",
          trackingState: "loading-model",
          label: "Running Browser MediaPipe Landmark Detection...",
        });

        try {
          if (vtoAssetConfig.jewelryType === "earring") {
            const detector = await createFaceLandmarker("IMAGE");
            const res = detector.detect(img);
            detector.close();
            if (res.faceLandmarks?.[0]) {
              placements = solveEarringPlacements(
                res.faceLandmarks[0],
                vtoAssetConfig,
                DEFAULT_VTO_ADJUSTMENT
              );
            }
          } else if (vtoAssetConfig.jewelryType === "necklace") {
            const [poseDet, faceDet] = await Promise.all([
              createPoseLandmarker("IMAGE"),
              createFaceLandmarker("IMAGE"),
            ]);
            const poseRes = poseDet.detect(img);
            const faceRes = faceDet.detect(img);
            poseDet.close();
            faceDet.close();
            placements = solveNecklacePlacement(
              {
                poseLandmarks: poseRes.landmarks?.[0],
                faceLandmarks: faceRes.faceLandmarks?.[0],
              },
              vtoAssetConfig,
              DEFAULT_VTO_ADJUSTMENT
            );
          } else if (
            vtoAssetConfig.jewelryType === "ring" ||
            vtoAssetConfig.jewelryType === "bracelet"
          ) {
            const handDet = await createHandLandmarker("IMAGE");
            const handRes = handDet.detect(img);
            handDet.close();
            if (handRes.landmarks?.[0]) {
              placements =
                vtoAssetConfig.jewelryType === "ring"
                  ? solveRingPlacement(
                      handRes.landmarks[0],
                      vtoAssetConfig,
                      adjustmentRef.current
                    )
                  : solveBraceletPlacement(
                      handRes.landmarks[0],
                      vtoAssetConfig,
                      DEFAULT_VTO_ADJUSTMENT
                    );
            }
          }
        } catch {
          placements = [];
        }

        photoDetectedPlacementsRef.current = placements;
      } else {
        placements = photoDetectedPlacementsRef.current ?? [];
      }

      const detected = placements.length > 0;
      const finalPlacements = detected
        ? placements.map((p) => ({
            ...p,
            x: p.x + adjustmentRef.current.offsetX,
            y: p.y + adjustmentRef.current.offsetY,
            widthNorm: p.widthNorm * adjustmentRef.current.scaleMultiplier,
            rotationRad:
              p.rotationRad +
              (adjustmentRef.current.rotationDeg * Math.PI) / 180,
            opacity: p.opacity * adjustmentRef.current.opacity,
          }))
        : [buildManualFallbackPlacement(vtoAssetConfig, adjustmentRef.current)];

      if (!canvasRef.current) return;
      renderVtoFrame({
        canvas: canvasRef.current,
        backgroundSource: img,
        backgroundWidth: img.naturalWidth,
        backgroundHeight: img.naturalHeight,
        mirrorBackground: false,
        placements: finalPlacements,
        assetImages: assets,
        brightness: adjustmentRef.current.brightness,
      });

      setTelemetry({
        mode: "photo",
        trackingState: detected ? "landmarks-detected" : "manual-fallback",
        label: detected
          ? "Photo Mode · MediaPipe Landmarks Detected (Local Browser)"
          : "Photo Mode · Low Landmark Confidence — Manual Positioning Active",
        hint: detected
          ? "Fine-tune placement with the sliders below. Your photo never leaves this browser."
          : "Could not reliably detect landmarks in this photo — use the X/Y, scale, and rotation sliders to position manually.",
      });
    },
    [vtoAssetConfig]
  );

  // Re-render uploaded photo when adjustments or selected jewelry change
  useEffect(() => {
    if (mode !== "photo" || !uploadedPhotoRef.current) return;
    void runPhotoRender(uploadedPhotoRef.current, false);
  }, [mode, vtoAssetConfig, adjustment, runPhotoRender]);

  async function handlePhotoUpload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;

    setPhotoError(null);
    stopLiveCamera();

    try {
      const sanitizedImg = await loadSanitizedLocalPhoto(file);
      uploadedPhotoRef.current = sanitizedImg;
      setMode("photo");
      setAdjustment(DEFAULT_VTO_ADJUSTMENT);
      await runPhotoRender(sanitizedImg, true);
    } catch (err) {
      setPhotoError(
        err instanceof Error ? err.message : "Could not process selected photo."
      );
    } finally {
      event.target.value = "";
    }
  }

  // MODE 3: Live WebRTC Camera + Real-Time MediaPipe VIDEO Tracking
  useEffect(() => {
    if (mode !== "camera" || !vtoAssetConfig) return;

    let cancelled = false;
    let rafId = 0;
    let faceLandmarker: FaceLandmarker | null = null;
    let handLandmarker: HandLandmarker | null = null;
    let poseLandmarker: PoseLandmarker | null = null;
    let lastInferenceMs = 0;
    let latestPlacements: VtoPlacementTransform[] = [];

    const smootherMap = smootherMapRef.current;
    smootherMap.clear();

    async function bootLiveCamera() {
      if (!vtoAssetConfig) return;
      setTelemetry({
        mode: "camera",
        trackingState: "loading-model",
        label: "Requesting Camera Permission & Loading MediaPipe...",
      });

      try {
        const stream = await startCameraStream(facingMode);
        if (cancelled) {
          stopCameraStream(stream);
          return;
        }
        streamRef.current = stream;

        const video = videoRef.current;
        if (!video) return;
        video.srcObject = stream;
        await video.play();

        const primaryAsset = await loadCorsImage(vtoAssetConfig.primaryAssetUrl);
        const assets = new Map<string, HTMLImageElement>([
          [vtoAssetConfig.primaryAssetUrl, primaryAsset],
        ]);

        if (vtoAssetConfig.jewelryType === "earring") {
          faceLandmarker = await createFaceLandmarker("VIDEO");
        } else if (vtoAssetConfig.jewelryType === "necklace") {
          [poseLandmarker, faceLandmarker] = await Promise.all([
            createPoseLandmarker("VIDEO"),
            createFaceLandmarker("VIDEO"),
          ]);
        } else {
          handLandmarker = await createHandLandmarker("VIDEO");
        }

        if (cancelled) return;

        const tick = (nowMs: number) => {
          if (cancelled || !videoRef.current || !canvasRef.current) return;
          const v = videoRef.current;

          if (v.readyState >= 2 && v.videoWidth > 0) {
            // Run MediaPipe inference at ~20 FPS while rendering smoothly at 60 FPS
            if (nowMs - lastInferenceMs >= 48) {
              lastInferenceMs = nowMs;
              const manual = adjustmentRef.current;
              let raw: VtoPlacementTransform[] = [];

              if (vtoAssetConfig.jewelryType === "earring" && faceLandmarker) {
                const res = faceLandmarker.detectForVideo(v, nowMs);
                if (res.faceLandmarks?.[0]) {
                  raw = solveEarringPlacements(
                    res.faceLandmarks[0],
                    vtoAssetConfig,
                    manual
                  );
                }
              } else if (vtoAssetConfig.jewelryType === "necklace") {
                const poseRes = poseLandmarker?.detectForVideo(v, nowMs);
                const faceRes = faceLandmarker?.detectForVideo(v, nowMs);
                raw = solveNecklacePlacement(
                  {
                    poseLandmarks: poseRes?.landmarks?.[0],
                    faceLandmarks: faceRes?.faceLandmarks?.[0],
                  },
                  vtoAssetConfig,
                  manual
                );
              } else if (handLandmarker) {
                const handRes = handLandmarker.detectForVideo(v, nowMs);
                if (handRes.landmarks?.[0]) {
                  raw =
                    vtoAssetConfig.jewelryType === "ring"
                      ? solveRingPlacement(
                          handRes.landmarks[0],
                          vtoAssetConfig,
                          manual
                        )
                      : solveBraceletPlacement(
                          handRes.landmarks[0],
                          vtoAssetConfig,
                          manual
                        );
                }
              }

              // Temporal One Euro Filter smoothing per anchor ID
              latestPlacements = raw.map((item) => {
                let smoother = smootherMap.get(item.id);
                if (!smoother) {
                  smoother = new TransformSmoother();
                  smootherMap.set(item.id, smoother);
                }
                const s = smoother.smooth(item, nowMs);
                return { ...item, ...s };
              });

              setTelemetry({
                mode: "camera",
                trackingState:
                  latestPlacements.length > 0
                    ? "landmarks-detected"
                    : "idle",
                label:
                  latestPlacements.length > 0
                    ? "Live Camera · MediaPipe Landmark Tracking Active"
                    : "Live Camera · Center Your Face / Hand in Clear Light",
              });
            }

            renderVtoFrame({
              canvas: canvasRef.current,
              backgroundSource: v,
              backgroundWidth: v.videoWidth,
              backgroundHeight: v.videoHeight,
              mirrorBackground: facingMode === "user",
              placements: latestPlacements,
              assetImages: assets,
              brightness: adjustmentRef.current.brightness,
            });
          }

          rafId = requestAnimationFrame(tick);
        };

        rafId = requestAnimationFrame(tick);
      } catch (err) {
        if (!cancelled) {
          stopLiveCamera();
          setTelemetry({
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
      faceLandmarker?.close();
      handLandmarker?.close();
      poseLandmarker?.close();
      stopLiveCamera();
    };
  }, [mode, facingMode, vtoAssetConfig, stopLiveCamera]);

  function handleResetPreview() {
    setAdjustment(DEFAULT_VTO_ADJUSTMENT);
    setPhotoError(null);
    if (mode === "camera") {
      stopLiveCamera();
    }
    setMode("model");
  }

  function handleDownloadSnapshot() {
    if (!canvasRef.current || !downloadConsent || !selectedProduct) return;
    exportCanvasSnapshot(
      canvasRef.current,
      `aurelia-tryon-${selectedProduct.slug}.png`
    );
  }

  const stock = selectedVariant ? getAvailableStock(selectedVariant) : 0;

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,58%)_minmax(0,42%)] lg:items-start xl:gap-8">
      {/* LEFT STAGE (~58% desktop): Large Model / Photo / Live Camera Preview */}
      <div className="min-w-0 space-y-5">
        {/* Mode Switcher Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-sand bg-alabaster p-3">
          <div className="flex flex-wrap gap-1.5">
            <Button
              type="button"
              size="sm"
              variant={mode === "model" ? "default" : "outline"}
              onClick={() => {
                stopLiveCamera();
                setMode("model");
              }}
              className={
                mode === "model"
                  ? "bg-obsidian text-ivory"
                  : "border-sand bg-ivory text-obsidian hover:bg-champagne"
              }
            >
              <User className="mr-1.5 size-3.5" aria-hidden="true" />
              Studio Model
            </Button>

            <Button
              type="button"
              size="sm"
              variant={mode === "photo" ? "default" : "outline"}
              onClick={() => fileInputRef.current?.click()}
              className={
                mode === "photo"
                  ? "bg-obsidian text-ivory"
                  : "border-sand bg-ivory text-obsidian hover:bg-champagne"
              }
            >
              <Upload className="mr-1.5 size-3.5" aria-hidden="true" />
              Upload Photo
            </Button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handlePhotoUpload}
              className="hidden"
              aria-label="Upload personal photo for local browser try-on"
            />

            <Button
              type="button"
              size="sm"
              variant={mode === "camera" ? "default" : "outline"}
              onClick={() => setMode("camera")}
              className={
                mode === "camera"
                  ? "bg-obsidian text-ivory"
                  : "border-sand bg-ivory text-obsidian hover:bg-champagne"
              }
            >
              <Camera className="mr-1.5 size-3.5" aria-hidden="true" />
              Live Camera
            </Button>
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
                className="border-sand bg-ivory text-xs text-obsidian"
              >
                <RefreshCw className="mr-1.5 size-3.5" aria-hidden="true" />
                Flip Camera
              </Button>
            ) : null}

            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleResetPreview}
              className="text-xs text-taupe hover:bg-champagne hover:text-obsidian"
            >
              <RotateCcw className="mr-1.5 size-3.5" aria-hidden="true" />
              Reset Preview
            </Button>
          </div>
        </div>

        {/* Hidden live video element feeding Canvas */}
        <video
          ref={videoRef}
          playsInline
          muted
          className="hidden"
          aria-hidden="true"
        />

        {/* Main VTO Canvas Stage */}
        <div className="relative aspect-[3/4] w-full overflow-hidden rounded-md border border-sand bg-champagne/50 sm:aspect-[4/4] lg:aspect-[5/5]">
          <canvas
            ref={canvasRef}
            className="size-full object-cover"
            aria-label="Virtual Try-On interactive preview canvas"
          />

          {/* Honest Tracking Status Badge */}
          <div className="absolute top-3 left-3 right-3 flex items-start justify-between gap-2">
            <Badge
              variant="outline"
              className="border-gold/60 bg-ivory/92 px-3 py-1 text-[15px] font-medium text-obsidian backdrop-blur-sm"
            >
              <Sparkles
                className="mr-1.5 size-3.5 shrink-0 text-gold-deep"
                aria-hidden="true"
              />
              {telemetry.label}
            </Badge>
          </div>

          {/* Camera Permission Fallback Overlay */}
          {telemetry.trackingState === "camera-denied" ? (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-ivory/92 p-8 text-center backdrop-blur-sm">
              <Camera className="mb-3 size-8 text-gold-deep" aria-hidden="true" />
              <p className="font-serif text-2xl font-medium text-obsidian">
                Camera Access Not Active
              </p>
              <p className="mt-2 max-w-sm text-sm text-taupe">
                {telemetry.hint}
              </p>
              <div className="mt-5 flex gap-2.5">
                <Button
                  type="button"
                  onClick={() => setMode("model")}
                  className="bg-obsidian text-ivory"
                >
                  Use Studio Model
                </Button>
                <Button
                  type="button"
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

        {photoError ? (
          <p role="alert" className="text-xs font-medium text-burgundy">
            {photoError}
          </p>
        ) : null}

        {telemetry.hint && telemetry.trackingState !== "camera-denied" ? (
          <p className="text-xs text-taupe">{telemetry.hint}</p>
        ) : null}

        {/* Studio Model Switcher (Mode 1) */}
        {mode === "model" && categoryModels.length > 1 ? (
          <div className="flex flex-wrap items-center gap-2 rounded-md border border-sand bg-alabaster p-3">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-taupe">
              <ImageIcon className="size-3.5 text-gold-deep" aria-hidden="true" />
              Switch Model:
            </span>
            {categoryModels.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setSelectedModelId(m.id)}
                className={`rounded-full border px-3 py-1 text-xs transition-colors ${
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

        {/* Manual Fine-Tuning Adjustments + Consented Snapshot Download */}
        <div className="space-y-4 rounded-md border border-sand bg-alabaster p-5">
          <div className="flex items-center justify-between">
            <p className="inline-flex items-center gap-2 text-xs font-semibold tracking-[0.18em] text-obsidian uppercase">
              <Sliders className="size-3.5 text-gold-deep" aria-hidden="true" />
              Manual Fit & Lighting Adjustments
            </p>
            <button
              type="button"
              onClick={() => setAdjustment(DEFAULT_VTO_ADJUSTMENT)}
              className="text-xs text-taupe hover:text-obsidian"
            >
              Reset Sliders
            </button>
          </div>

          {activeCategory === "ring" ? (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-taupe">Target Finger:</span>
              {FINGERS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() =>
                    setAdjustment((prev) => ({ ...prev, selectedFinger: f.id }))
                  }
                  className={`rounded-full border px-3 py-1 text-xs ${
                    adjustment.selectedFinger === f.id
                      ? "border-gold bg-champagne font-medium text-obsidian"
                      : "border-sand bg-ivory text-taupe hover:text-obsidian"
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          ) : null}

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs">
                <Label className="text-taupe">Horizontal Nudge (X)</Label>
                <span className="font-mono text-obsidian">
                  {Math.round(adjustment.offsetX * 100)}%
                </span>
              </div>
              <Slider
                value={[adjustment.offsetX]}
                min={-0.2}
                max={0.2}
                step={0.005}
                onValueChange={([v]) =>
                  setAdjustment((prev) => ({ ...prev, offsetX: v ?? 0 }))
                }
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between text-xs">
                <Label className="text-taupe">Vertical Nudge (Y)</Label>
                <span className="font-mono text-obsidian">
                  {Math.round(adjustment.offsetY * 100)}%
                </span>
              </div>
              <Slider
                value={[adjustment.offsetY]}
                min={-0.2}
                max={0.2}
                step={0.005}
                onValueChange={([v]) =>
                  setAdjustment((prev) => ({ ...prev, offsetY: v ?? 0 }))
                }
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between text-xs">
                <Label className="text-taupe">Scale / Proportion</Label>
                <span className="font-mono text-obsidian">
                  {Math.round(adjustment.scaleMultiplier * 100)}%
                </span>
              </div>
              <Slider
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

            <div className="space-y-1.5">
              <div className="flex justify-between text-xs">
                <Label className="text-taupe">Rotation & Lighting</Label>
                <span className="font-mono text-obsidian">
                  {adjustment.rotationDeg}° ·{" "}
                  {Math.round(adjustment.brightness * 100)}%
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

          <div className="flex flex-col justify-between gap-3 border-t border-sand pt-4 sm:flex-row sm:items-center">
            <label className="flex cursor-pointer items-center gap-2 text-xs text-taupe">
              <Checkbox
                checked={downloadConsent}
                onCheckedChange={(checked) =>
                  setDownloadConsent(Boolean(checked))
                }
              />
              <span>I consent to download this local preview image to my device</span>
            </label>

            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={!downloadConsent}
              onClick={handleDownloadSnapshot}
              className="border-gold/70 bg-ivory text-xs text-obsidian hover:bg-champagne disabled:opacity-45"
            >
              <Download className="mr-1.5 size-3.5" aria-hidden="true" />
              Download Preview
            </Button>
          </div>
        </div>

        {/* Privacy Notice */}
        <p className="flex items-start gap-2 rounded-md border border-sand bg-champagne/40 p-3.5 text-xs leading-relaxed text-taupe">
          <ShieldCheck
            className="mt-0.5 size-4 shrink-0 text-gold-deep"
            aria-hidden="true"
          />
          <span>
            <strong className="text-obsidian">Privacy-First Try-On:</strong>{" "}
            Uploaded photographs and live camera frames run 100% locally in your
            browser using MediaPipe. No personal images are uploaded to or stored
            on our servers. Preview is a landmark-guided visual fit guide.
          </span>
        </p>
      </div>

      {/* RIGHT CATALOG (~42% desktop): Category Selector, Selectable Jewelry Items & Add to Cart */}
      <div className="min-w-0 space-y-6 rounded-md border border-sand bg-alabaster p-5 sm:p-6 lg:sticky lg:top-28">
        <div>
          <p className="text-[16px] font-semibold tracking-[0.18em] text-gold-deep uppercase">
            1. Select Jewelry Type
          </p>
          <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-2">
            {VTO_CATEGORIES.map((cat) => {
              const active = activeCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => handleCategoryChange(cat.id)}
                  className={`rounded-md border px-3.5 py-2.5 text-[17px] font-medium tracking-wider uppercase transition-colors ${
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

        <div>
          <p className="text-[16px] font-semibold tracking-[0.18em] text-gold-deep uppercase">
            2. Choose Piece to Preview ({categoryProducts.length})
          </p>
          <div className="mt-3 grid max-h-80 grid-cols-2 gap-3.5 overflow-y-auto pr-1">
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
                  onClick={() => handleSelectProduct(product)}
                  className={`flex flex-col overflow-hidden rounded-md border text-left transition-all ${
                    isSelected
                      ? "border-gold bg-champagne/55 ring-2 ring-gold/35"
                      : "border-sand bg-ivory hover:border-gold/70"
                  }`}
                >
                  <div className="relative aspect-square w-full bg-champagne/40">
                    <Image
                      src={img}
                      alt={product.name}
                      fill
                      sizes="200px"
                      className="object-cover"
                    />
                  </div>
                  <div className="p-3">
                    <p className="line-clamp-1 font-serif text-[20px] font-medium text-obsidian">
                      {product.name}
                    </p>
                    <p className="price-php mt-0.5 text-[18px] font-semibold text-obsidian">
                      {formatPhpFromCentavos(product.basePriceCentavos, {
                        trimZeroCentavos: true,
                      })}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Selected Jewelry Summary & Direct Add to Cart */}
        {selectedProduct ? (
          <div className="space-y-4 border-t border-sand pt-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[15.5px] tracking-[0.16em] text-gold-deep uppercase">
                  Currently Trying On
                </p>
                <h2 className="mt-1 font-serif text-[30px] font-medium text-obsidian">
                  {selectedProduct.name}
                </h2>
              </div>
              <p className="price-php text-[26px] font-semibold text-obsidian">
                {formatPhpFromCentavos(
                  selectedVariant?.priceCentavos ??
                    selectedProduct.basePriceCentavos
                )}
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              {selectedProduct.variants.map((variant) => (
                <button
                  key={variant.id}
                  type="button"
                  onClick={() => setSelectedVariantId(variant.id)}
                  className={`rounded-md border px-3 py-1.5 text-[17px] ${
                    variant.id === selectedVariant?.id
                      ? "border-gold bg-champagne font-medium text-obsidian"
                      : "border-sand bg-ivory text-taupe hover:text-obsidian"
                  }`}
                >
                  {variant.title}
                </button>
              ))}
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
                className="h-12 w-full bg-obsidian text-[17.5px] font-medium tracking-[0.15em] text-ivory uppercase hover:bg-obsidian/90"
              >
                <ShoppingBag className="mr-2 size-4" aria-hidden="true" />
                Add Selected Jewelry to Cart
              </Button>

              <Button
                asChild
                variant="outline"
                className="h-11 w-full border-sand bg-ivory text-[17.5px] text-obsidian hover:bg-champagne"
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
