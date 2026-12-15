# Virtual Try-On (VTO) Technical Plan

## 1. Architectural Vision & Honesty Standard

The Virtual Try-On engine is built as a **standalone, modular browser subsystem** (`src/lib/vto/`) decoupled from e-commerce state, cart, and database logic. It runs 100% on-device using **MediaPipe Tasks Vision** (`@mediapipe/tasks-vision`), **WebRTC**, and **HTML5 Canvas / WebGL**.

### Honesty & Transparency Standard (Non-Negotiable)

- **No Fake "AI" Overlays**: Static overlays are never marketed as live AI 3D tracking.
- **Explicit Tracking Telemetry**: The UI distinguishes clearly between:
  - *Model Preview Mode*: Uses studio photography calibrated with verified anatomical anchors (`vto_preset_models.precomputed_anchors_json`), optionally verifiable via MediaPipe `IMAGE` mode.
  - *Photo Upload Mode*: Runs real MediaPipe `IMAGE` landmark detection on the customer's uploaded photo and reports detection status (`Landmarks Detected` vs `Low Confidence — Manual Placement Active`).
  - *Live Camera Mode*: Runs real-time MediaPipe `VIDEO` landmark tracking with live tracking indicator and automatic pause/hide when no face/hand/pose is detected.
- **Realistic Expectations**: Copy accurately describes the feature as **Landmark-Guided Virtual Fit Preview** using studio-grade transparent jewelry imagery with real-time positioning and manual fine-tuning — never claiming volumetric raytraced 3D physics.

---

## 2. Modular Engine Architecture

```mermaid
flowchart LR
    subgraph Host["Storefront UI Host (Next.js Client)"]
        Modal["TryOnModal / TryOnStudio\n(Lazy-loaded ssr:false)"]
        Controls["Mode Switcher + Manual\nAdjustment Sliders + Snapshot"]
    end

    subgraph Engine["Independent VTO Engine (src/lib/vto/)"]
        API["VtoEngine Controller\n(Public Typed Interface)"]
        Input["Source Adapters\n1. PresetModelSource\n2. UploadedPhotoSource\n3. WebRtcCameraSource"]
        MP["MediaPipe Detector Pool\n(Face / Hand / Pose\nWASM + GPU/CPU Fallback)"]
        Solvers["Category Positioning Solvers\n(Earring / Necklace / Ring / Bracelet)"]
        Smooth["One Euro Filter\n(Temporal Jitter Smoothing)"]
        Render["High-DPI Compositor\n(Canvas 2D + Optional WebGL Blend)"]
    end

    Modal -- "VtoProductInput + VtoManualOffset" --> API
    Controls --> API
    API --> Input
    Input -- "ImageBitmap / HTMLVideoElement" --> MP
    MP -- "Normalized 3D Landmarks +\nTransformation Matrix" --> Solvers
    Solvers -- "Target Pose Transform(s)" --> Smooth
    Smooth -- "Smoothed Transform + Manual Offsets" --> Render
    Render -- "Rendered Frame + Telemetry Callback" --> Modal
```

### Module Isolation Contract

`src/lib/vto/` **never imports** from `src/features/`, `src/lib/supabase/`, `src/lib/paymongo/`, or Next.js routing APIs. All inputs enter via strict TypeScript interfaces:

```ts
export type VtoCategory = 'earring' | 'necklace' | 'ring' | 'bracelet';
export type VtoMode = 'model' | 'photo' | 'camera';

export interface VtoAssetConfig {
  jewelryType: VtoCategory;
  primaryAssetUrl: string;
  secondaryAssetUrl?: string | null;
  anchorX: number;            // 0..1 normalized pivot inside asset PNG/WebP
  anchorY: number;            // 0..1 normalized pivot inside asset PNG/WebP
  defaultScale: number;       // Calibrated baseline multiplier
  physicalWidthMm?: number;   // Real-world reference dimension
  rotationOffsetDeg: number;
  offsetXNorm: number;
  offsetYNorm: number;
  bilateralMode?: 'pair_mirrored' | 'pair_distinct' | 'single';
  necklaceDropRatio?: number; // Controls choker vs princess vs matinee hang
  defaultFinger?: 'ring' | 'index' | 'middle' | 'pinky';
  blendMode?: GlobalCompositeOperation;
}

export interface VtoManualAdjustment {
  offsetX: number;            // Fine pixel/normalized nudge (-0.25..0.25)
  offsetY: number;            // (-0.25..0.25)
  scaleMultiplier: number;    // (0.6..1.6)
  rotationDeg: number;        // (-45..45)
  brightness: number;         // (0.8..1.25) for lighting harmony
  opacity: number;            // (0.7..1.0)
  selectedFinger?: 'ring' | 'index' | 'middle' | 'pinky';
}
```

---

## 3. Landmark Detection & Positioning Pipelines by Jewelry Type

All MediaPipe models load **lazily on demand** (only the landmarker(s) required for the active jewelry category are downloaded and initialized via `FilesetResolver.forVisionTasks`).

### 3.1 Earrings — Face Tracking (`FaceLandmarker`)

- **Model**: `face_landmarker.task` (478 3D facial landmarks + `outputFacialTransformationMatrixes: true`).
- **Anchor Calculation**:
  - Estimate **left earlobe** from lower ear/jaw contour cluster (landmarks `132`, `177`, `215`, `137`) and **right earlobe** from mirrored cluster (`361`, `401`, `435`, `366`), refined with outward cheek-normal offset derived from inter-temple / cheekbone width (`234` ↔ `454`).
  - **Scale reference**: Inter-ocular distance (outer eye corners `33` ↔ `263`) or face width (`234` ↔ `454`), mapped against `physicalWidthMm` and `defaultScale` so earrings stay proportionate as the customer moves closer or farther from the camera.
  - **Rotation**: Head roll angle computed from eye line (`33` → `263`), dampened slightly for dangling drop earrings (simulated vertical gravity hang vs rigid stud rotation).
  - **Head-Yaw Occlusion**: Extract head yaw from `facialTransformationMatrixes`. When the head turns beyond `±28°`, progressively fade/hide the far occluded earring rather than rendering it floating over the cheek.
  - **Bilateral Rendering**: Renders `pair_mirrored` (auto horizontal flip for right ear), `pair_distinct` (separate `secondaryAssetUrl`), or `single` (ear cuff / single stud).

### 3.2 Necklaces — Neck & Clavicle Positioning (`PoseLandmarker` + `FaceLandmarker`)

- **Models**: `pose_landmarker_lite.task` (33 skeletal body landmarks) paired with `face_landmarker.task` (for chin/jaw precision when face is in frame).
- **Anchor Calculation**:
  - Primary shoulder span from Pose landmarks `11` (left shoulder) and `12` (right shoulder); midpoint `M_shoulders` establishes collarbone axis and torso tilt angle `atan2(y12 - y11, x12 - x11)`.
  - Chin anchor (`FaceLandmarker` `152`, or fallback nose/mouth Pose landmarks `0`, `9`, `10` if face mesh unavailable) defines upper neck clearance.
  - **Neck Base Anchor**: Interpolated vertically between `chin` and `M_shoulders` using `necklaceDropRatio` (choker `~0.55`, 16–18" princess `~0.85`, 20"+ matinee `~1.10`), preventing necklaces from colliding with the chin.
  - **Scale reference**: Proportional to shoulder width `||P12 - P11||` (clamped by jaw width when zoomed tightly on neck/face).
  - **Perspective / Perspective Warp**: Subtle horizontal foreshortening proportional to shoulder Z-depth difference (`z12 - z11`) and gentle neck-shadow vignette under chain edges for visual grounding.

### 3.3 Rings — Hand & Finger Tracking (`HandLandmarker`)

- **Model**: `hand_landmarker.task` (21 3D landmarks per hand, `numHands: 2`, handedness classification).
- **Anchor Calculation**:
  - Default target finger: **Ring finger** (MCP `13` → PIP `14`), with instant UI toggle allowing the customer to switch to **Index (`5`→`6`)**, **Middle (`9`→`10`)**, or **Pinky (`17`→`18`)** on either Left or Right hand.
  - **Placement Point**: Positioned along the proximal phalanx vector at `t = 0.42` between `MCP` and `PIP` (natural ring seating zone), offset by calibrated `offsetXNorm`/`offsetYNorm`.
  - **Rotation**: Angle perpendicular to finger axis `atan2(PIP.y - MCP.y, PIP.x - MCP.x) + π/2`.
  - **Scale reference**: Estimated finger width from inter-knuckle distance (`||MCP_adjacent - MCP_target||` scaled by anatomical finger-width factor) and palm scale (`||Wrist(0) - MiddleMCP(9)||`).
  - **Hand Orientation Check**: Compute palm normal via cross product of `(Wrist → IndexMCP)` and `(Wrist → PinkyMCP)` combined with `handedness`. Display a helpful gentle prompt ("Show back of hand for clearest ring preview") if palm faces camera, while still allowing try-on.
  - **Optional 2-Layer Band Depth**: If `secondaryAssetUrl` provides an inner-band/shadow layer, composite with subtle edge feathering around finger sides.

### 3.4 Bracelets — Wrist Tracking (`HandLandmarker` + Optional `PoseLandmarker`)

- **Models**: `hand_landmarker.task` (primary for close-up wrist shots) + optional `pose_landmarker_lite.task` (for wider torso/arm frames where forearm angle improves accuracy).
- **Anchor Calculation**:
  - Wrist anchor from `HandLandmarker` landmark `0` shifted slightly proximally (toward the forearm) along the inverted vector from Middle MCP (`9`) → Wrist (`0`).
  - When Pose landmarks (`13`/`14` elbow, `15`/`16` wrist) are simultaneously visible, use the true forearm axis `(Elbow → Wrist)` for exact cuff/bangle perpendicular alignment.
  - **Scale reference**: Wrist width estimated from palm base width (`||IndexMCP(5) - PinkyMCP(17)|| * 0.78`), refined with `physicalWidthMm` and `defaultScale`.
  - **Visibility Guard**: Hide overlay smoothly when wrist exits frame or detection confidence drops below `0.6`.

---

## 4. Three Operating Modes

| Aspect | Mode 1: Preconfigured Model Preview | Mode 2: Customer Photo Upload | Mode 3: Live Camera Tracking |
| --- | --- | --- | --- |
| **User Friction** | Instant (0 permissions, 0 upload) | Low (file picker / mobile gallery) | Medium (explicit WebRTC camera consent) |
| **Input Source** | Curated luxury studio models (`vto_preset_models`) matching the piece's category & inclusive Filipino skin tones | Local `File` (`JPEG`/`PNG`/`WebP`, `<= 10MB`), decoded via `createImageBitmap` with EXIF orientation correction & downscaled to `<= 1920px` | `navigator.mediaDevices.getUserMedia` (`1280x720` ideal, `facingMode: 'user'` for earrings/necklaces, `'environment'` default option for rings/bracelets) |
| **MediaPipe Mode** | Instant precomputed anchors from DB (`precomputed_anchors_json`) | `runningMode: "IMAGE"` single-shot inference on upload | `runningMode: "VIDEO"` continuous `detectForVideo(video, timestampMs)` |
| **Manual Adjustments** | Enabled (nudge, scale, rotate, finger switch) | Enabled + full drag-to-reposition fallback if no landmark found | Enabled (live offset deltas applied on top of smoothed tracked coordinates) |
| **Privacy** | Public studio photography | 100% browser RAM only — **zero network upload**; EXIF GPS stripped on canvas redraw | 100% browser RAM only — stream tracks immediately stopped on close or `visibilitychange` |

---

## 5. Temporal Smoothing, Rendering & Performance

### 5.1 Elimination of Landmark Jitter (One Euro Filter)

Raw frame-to-frame MediaPipe landmarks exhibit subtle high-frequency jitter that makes luxury jewelry look "shaky". `src/lib/vto/positioning/smoothing.ts` implements a **One Euro Filter** across `(x, y, scale, sin(angle), cos(angle))` (using circular vector smoothing for rotation to prevent `-180°/+180°` wrap glitches):
- Low cutoff when the customer holds still → rock-steady, crisp jewelry placement.
- High responsiveness when the customer turns their head or moves their hand → minimal trailing lag.

### 5.2 Rendering Strategy (Canvas 2D Primary + Optional WebGL Enhancement)

- **Primary Renderer (`canvas2d.ts`)**:
  - Scales backing canvas by `Math.min(window.devicePixelRatio, 2)` for razor-sharp retina rendering without choking mobile GPUs.
  - Handles mirrored selfie coordinate transforms cleanly (video mirrored horizontally while keeping asymmetric jewelry text/facets orientable).
  - Applies calibrated **contact drop-shadow** (`shadowColor: rgba(28, 25, 23, 0.25)`, subtle blur/offset) and user-adjustable brightness/contrast filter (`ctx.filter`) so gold and diamond luster harmonize naturally with ambient room lighting.
- **Optional WebGL Enhancement (Phase 6.5 / Progressive)**:
  - Lightweight WebGL2 fragment shader pass for subtle warm/cool ambient white-balance sampling from the surrounding skin patch around the anchor point, gracefully falling back to Canvas 2D whenever WebGL context is unavailable or lost.

### 5.3 Mobile & Thermal Performance Budget

- **Lazy Loading**: `@mediapipe/tasks-vision` and `.task` weights are fetched only when the user opens Try-On, never during homepage or catalog browsing.
- **GPU Delegate with CPU Fallback**: Initialize MediaPipe with `delegate: "GPU"`; catch initialization errors and retry cleanly with `delegate: "CPU"` while informing the engine to throttle inference rate.
- **Decoupled Inference & Render Rates**: Run MediaPipe inference at 15–24 FPS (adaptive based on measured inference ms) while Canvas renders video + smoothed transforms at up to 60 FPS.
- **Memory & Battery Hygiene**:
  - Pause inference loop immediately when `document.hidden === true`.
  - Call `.close()` on MediaPipe landmarker instances and `track.stop()` on all `MediaStreamTrack`s on unmount or mode switch.
  - Reuse a single offscreen canvas buffer instead of allocating canvases per frame.

---

## 6. Asset Requirements & Admin Calibration Workflow

Realism in 2D/2.5D landmark try-on depends directly on disciplined asset production:

### 6.1 Jewelry VTO Asset Guidelines
- **Format**: Transparent PNG or lossless WebP (`vto-assets` bucket), sRGB color space, `600px–1200px` max edge (`<= 4MB`, typically `80–250KB` as WebP).
- **Framing**: Straight-on orthographic studio shot with clean alpha edge (no white halo), tightly cropped around the piece.
  - *Earrings*: Vertical orientation with clasp/hook top-center (`anchor_y ≈ 0.08–0.15`).
  - *Necklaces*: Symmetrical frontal drape laid on neutral stand then cleanly cut out (`anchor_x = 0.50`, `anchor_y ≈ 0.15` at collar line).
  - *Rings*: Top-down dorsal band view (`anchor_x = 0.50`, `anchor_y = 0.50`) so gem crown centers on finger axis.
  - *Bracelets*: Frontal wrist arc/cuff view (`anchor_x = 0.50`, `anchor_y = 0.50`).

### 6.2 Admin Calibration Tool (`/admin/products/[id]/vto`)
- Admin uploads the transparent asset and selects the `jewelry_type`.
- The calibration screen embeds the **same `VtoEngine` in Model Preview mode** against the category's preset models.
- Admin drags anchor crosshair (`anchor_x`, `anchor_y`), adjusts `default_scale`, `rotation_offset_deg`, `offset_x_norm`, `offset_y_norm`, and `necklace_drop_ratio` with live preview across multiple models.
- Clicking **"Verify & Enable VTO"** saves `vto_configs.is_verified = true` and `products.is_vto_enabled = true`. Unverified pieces never expose the "Try On Virtually" button to shoppers.

---

## 7. Graceful Degradation & Error Recovery

| Condition | Engine Behavior |
| --- | --- |
| Camera permission denied / no webcam present | Never crash; display refined fallback banner explaining camera access is off and switch seamlessly to **Model Preview** or **Upload Photo** |
| Low light / landmark not detected in Live mode | Hide overlay gracefully (never freeze jewelry mid-air) and show subtle guidance ("Center your face/hand in bright light") |
| Photo upload has partial/unclear landmarks | Alert user transparently ("We couldn't automatically detect your ear/hand — drag and resize to preview") and unlock full direct-manipulation canvas controls |
| Browser lacks WebGL / WASM SIMD (legacy devices) | Fall back to CPU WASM delegate; if WASM fails entirely, offer Model Preview with precomputed coordinates + manual photo preview |
| Tab backgrounded / modal closed | Halt `requestAnimationFrame`, stop all camera tracks, revoke uploaded `ObjectURL`s |
