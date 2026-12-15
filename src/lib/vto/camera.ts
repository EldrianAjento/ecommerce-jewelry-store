/**
 * Explicit WebRTC camera helper — only called upon user click, never on page load.
 * Guarantees full MediaStreamTrack teardown to turn off camera hardware LEDs cleanly.
 */
export async function startCameraStream(
  facingMode: "user" | "environment"
): Promise<MediaStream> {
  if (
    typeof navigator === "undefined" ||
    !navigator.mediaDevices ||
    !navigator.mediaDevices.getUserMedia
  ) {
    throw new Error(
      "Camera access requires a modern browser over HTTPS or localhost."
    );
  }

  return navigator.mediaDevices.getUserMedia({
    audio: false,
    video: {
      facingMode: { ideal: facingMode },
      width: { ideal: 1280 },
      height: { ideal: 720 },
    },
  });
}

export function stopCameraStream(stream: MediaStream | null): void {
  if (!stream) return;
  for (const track of stream.getTracks()) {
    track.stop();
  }
}

/**
 * Decodes an uploaded customer photo strictly in browser memory, strips EXIF GPS
 * metadata by redrawing onto an offscreen canvas (capped at 1600px), and returns
 * a clean HTMLImageElement. Zero network upload ever occurs.
 */
export async function loadSanitizedLocalPhoto(
  file: File
): Promise<HTMLImageElement> {
  const allowed = ["image/jpeg", "image/png", "image/webp"];
  if (!allowed.includes(file.type)) {
    throw new Error("Please select a JPEG, PNG, or WebP photograph.");
  }
  if (file.size > 10 * 1024 * 1024) {
    throw new Error("Please select a photo smaller than 10 MB.");
  }

  const bitmap = await createImageBitmap(file, {
    imageOrientation: "from-image",
  });

  const maxEdge = 1600;
  const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height));
  const w = Math.round(bitmap.width * scale);
  const h = Math.round(bitmap.height * scale);

  const offscreen = document.createElement("canvas");
  offscreen.width = w;
  offscreen.height = h;
  const ctx = offscreen.getContext("2d");
  if (!ctx) {
    bitmap.close();
    throw new Error("Canvas context unavailable.");
  }

  ctx.drawImage(bitmap, 0, 0, w, h);
  bitmap.close();

  const dataUrl = offscreen.toDataURL("image/jpeg", 0.92);
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new window.Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Could not decode uploaded photograph."));
    img.src = dataUrl;
  });
}
