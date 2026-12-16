/**
 * One Euro Filter implementation for smooth, low-latency temporal stabilization
 * of real-time MediaPipe landmark transforms. Guarded against NaN/Infinity inputs.
 */
class LowPassFilter {
  private prev: number | null = null;

  filter(value: number, alpha: number): number {
    if (!Number.isFinite(value)) {
      return this.prev ?? 0;
    }
    const safeAlpha = Number.isFinite(alpha)
      ? Math.min(1, Math.max(0, alpha))
      : 1;
    if (this.prev === null) {
      this.prev = value;
      return value;
    }
    const next = safeAlpha * value + (1 - safeAlpha) * this.prev;
    this.prev = next;
    return next;
  }

  reset() {
    this.prev = null;
  }
}

export class OneEuroFilter {
  private readonly minCutoff: number;
  private readonly beta: number;
  private readonly dCutoff: number;
  private readonly xFilter = new LowPassFilter();
  private readonly dxFilter = new LowPassFilter();
  private lastTimeMs: number | null = null;
  private lastRawValue: number | null = null;

  constructor(options?: { minCutoff?: number; beta?: number; dCutoff?: number }) {
    this.minCutoff = Math.max(1e-4, options?.minCutoff ?? 1.4);
    this.beta = Math.max(0, options?.beta ?? 0.08);
    this.dCutoff = Math.max(1e-4, options?.dCutoff ?? 1.0);
  }

  private alpha(cutoff: number, dtSec: number): number {
    const safeCutoff = Math.max(1e-4, Number.isFinite(cutoff) ? cutoff : this.minCutoff);
    const safeDt = Math.max(1 / 240, Number.isFinite(dtSec) ? dtSec : 1 / 60);
    const tau = 1.0 / (2 * Math.PI * safeCutoff);
    return 1.0 / (1.0 + tau / safeDt);
  }

  filter(value: number, timestampMs: number): number {
    if (!Number.isFinite(value) || !Number.isFinite(timestampMs)) {
      return this.lastRawValue ?? 0;
    }

    if (this.lastTimeMs === null || this.lastRawValue === null) {
      this.lastTimeMs = timestampMs;
      this.lastRawValue = value;
      return this.xFilter.filter(value, 1);
    }

    const dtSec = Math.max(1 / 120, (timestampMs - this.lastTimeMs) / 1000);
    this.lastTimeMs = timestampMs;

    const dValue = (value - this.lastRawValue) / dtSec;
    this.lastRawValue = value;

    const edValue = this.dxFilter.filter(
      dValue,
      this.alpha(this.dCutoff, dtSec)
    );
    const cutoff = this.minCutoff + this.beta * Math.abs(edValue);
    return this.xFilter.filter(value, this.alpha(cutoff, dtSec));
  }

  reset() {
    this.lastTimeMs = null;
    this.lastRawValue = null;
    this.xFilter.reset();
    this.dxFilter.reset();
  }
}

export class TransformSmoother {
  private readonly x = new OneEuroFilter();
  private readonly y = new OneEuroFilter();
  private readonly width = new OneEuroFilter({ minCutoff: 1.0, beta: 0.04 });
  private readonly sinRot = new OneEuroFilter({ minCutoff: 1.2, beta: 0.05 });
  private readonly cosRot = new OneEuroFilter({ minCutoff: 1.2, beta: 0.05 });
  private readonly arch = new OneEuroFilter({ minCutoff: 0.9, beta: 0.03 });

  smooth(
    pose: {
      x: number;
      y: number;
      widthNorm: number;
      rotationRad: number;
      archFactor?: number;
    },
    timestampMs: number
  ) {
    const sx = this.x.filter(pose.x, timestampMs);
    const sy = this.y.filter(pose.y, timestampMs);
    const sw = this.width.filter(pose.widthNorm, timestampMs);
    const sSin = this.sinRot.filter(Math.sin(pose.rotationRad), timestampMs);
    const sCos = this.cosRot.filter(Math.cos(pose.rotationRad), timestampMs);
    const smoothedArch =
      pose.archFactor !== undefined
        ? this.arch.filter(pose.archFactor, timestampMs)
        : undefined;

    return {
      x: sx,
      y: sy,
      widthNorm: sw,
      rotationRad: Math.atan2(sSin, sCos),
      ...(smoothedArch !== undefined ? { archFactor: smoothedArch } : {}),
    };
  }

  reset() {
    this.x.reset();
    this.y.reset();
    this.width.reset();
    this.sinRot.reset();
    this.cosRot.reset();
    this.arch.reset();
  }
}
