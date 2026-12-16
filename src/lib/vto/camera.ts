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
 * Verifies real binary image magic headers (JPEG, PNG, or WebP) rather than
 * trusting OS-extension MIME strings alone.
 */
async function hasSupportedImageSignature(file: File): Promise<boolean> {
  try {
    const header = new Uint8Array(await file.slice(0, 12).arrayBuffer());
    if (header.length < 12) return false;

    // JPEG: FF D8 FF
    const isJpeg =
      header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff;
    // PNG: 89 50 4E 47 0D 0A 1A 0A
    const isPng =
      header[0] === 0x89 &&
      header[1] === 0x50 &&
      header[2] === 0x4e &&
      header[3] === 0x47 &&
      header[4] === 0x0d &&
      header[5] === 0x0a &&
      header[6] === 0x1a &&
      header[7] === 0x0a;
    // WebP: RIFF....WEBP
    const isWebp =
      header[0] === 0x52 &&
      header[1] === 0x49 &&
      header[2] === 0x46 &&
      header[3] === 0x46 &&
      header[8] === 0x57 &&
      header[9] === 0x45 &&
      header[10] === 0x42 &&
      header[11] === 0x50;

    return isJpeg || isPng || isWebp;
  } catch {
    return false;
  }
}

async function decodeImageFallback(file: File): Promise<HTMLImageElement> {
  const objectUrl = URL.createObjectURL(file);
  try {
    return await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new window.Image();
      img.onload = () => resolve(img);
      img.onerror = () =>
        reject(new Error("Could not decode uploaded photograph."));
      img.src = objectUrl;
    });
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/**
 * Decodes an uploaded customer photo strictly in browser memory, verifies magic
 * bytes, strips EXIF GPS metadata by redrawing onto an offscreen canvas (capped
 * at 1600px on a soft champagne backdrop), and returns a clean HTMLImageElement.
 * Zero network upload ever occurs.
 */
export async function loadSanitizedLocalPhoto(
  file: File
): Promise<HTMLImageElement> {
  const allowed = ["image/jpeg", "image/png", "image/webp"];
  if (!allowed.includes(file.type)) {
    throw new Error("Please select a JPEG, PNG, or WebP photograph.");
  }
  if (file.size <= 0) {
    throw new Error("The selected photograph is empty. Please choose another file.");
  }
  if (file.size > 10 * 1024 * 1024) {
    throw new Error("Please select a photo smaller than 10 MB.");
  }

  const validHeader = await hasSupportedImageSignature(file);
  if (!validHeader) {
    throw new Error(
      "Unsupported or corrupted image file. Please upload a valid JPEG, PNG, or WebP photo."
    );
  }

  let bitmap: ImageBitmap | null = null;
  let fallbackImg: HTMLImageElement | null = null;

  try {
    if (typeof createImageBitmap === "function") {
      try {
        bitmap = await createImageBitmap(file, {
          imageOrientation: "from-image",
        });
      } catch {
        try {
          bitmap = await createImageBitmap(file);
        } catch {
          fallbackImg = await decodeImageFallback(file);
        }
      }
    } else {
      fallbackImg = await decodeImageFallback(file);
    }

    const srcWidth = bitmap ? bitmap.width : (fallbackImg?.naturalWidth ?? 0);
    const srcHeight = bitmap ? bitmap.height : (fallbackImg?.naturalHeight ?? 0);

    if (srcWidth <= 0 || srcHeight <= 0) {
      throw new Error("Could not read dimensions of the uploaded photograph.");
    }

    const maxEdge = 1600;
    const scale = Math.min(1, maxEdge / Math.max(srcWidth, srcHeight));
    const w = Math.max(1, Math.round(srcWidth * scale));
    const h = Math.max(1, Math.round(srcHeight * scale));

    const offscreen = document.createElement("canvas");
    offscreen.width = w;
    offscreen.height = h;
    const ctx = offscreen.getContext("2d");
    if (!ctx) {
      throw new Error("Canvas context unavailable.");
    }

    // Fill warm champagne backdrop so transparent PNG/WebP photos never turn solid black on JPEG export
    ctx.fillStyle = "#F0E9DE";
    ctx.fillRect(0, 0, w, h);

    if (bitmap) {
      ctx.drawImage(bitmap, 0, 0, w, h);
    } else if (fallbackImg) {
      ctx.drawImage(fallbackImg, 0, 0, w, h);
    }

    const dataUrl = offscreen.toDataURL("image/jpeg", 0.92);
    return await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new window.Image();
      img.onload = () => resolve(img);
      img.onerror = () =>
        reject(new Error("Could not decode uploaded photograph."));
      img.src = dataUrl;
    });
  } catch (err) {
    if (err instanceof Error && err.message.startsWith("Please")) {
      throw err;
    }
    if (
      err instanceof Error &&
      (err.message.includes("Unsupported") ||
        err.message.includes("Could not") ||
        err.message.includes("Canvas"))
    ) {
      throw err;
    }
    throw new Error(
      "Could not process the selected photograph. Please try a different JPEG, PNG, or WebP image."
    );
  } finally {
    bitmap?.close();
  }
}
