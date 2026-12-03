export interface Camera {
  /** Pusat pandangan dalam koordinat dunia (piksel isometrik). */
  x: number;
  y: number;
  zoom: number;
}

export interface Bounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

export const MIN_ZOOM = 0.32;
export const MAX_ZOOM = 2.6;

export const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

export function clampCamera(c: Camera, b: Bounds): Camera {
  return {
    zoom: clamp(c.zoom, MIN_ZOOM, MAX_ZOOM),
    x: clamp(c.x, b.minX, b.maxX),
    y: clamp(c.y, b.minY, b.maxY),
  };
}

/** Layar (relatif ke kiri-atas viewport) → dunia. */
export function screenToWorld(c: Camera, sx: number, sy: number, vw: number, vh: number): { x: number; y: number } {
  return { x: (sx - vw / 2) / c.zoom + c.x, y: (sy - vh / 2) / c.zoom + c.y };
}

/** Zoom dengan titik layar `ax,ay` tetap di tempatnya (cubit dua jari / roda mouse). */
export function zoomAt(c: Camera, factor: number, ax: number, ay: number, vw: number, vh: number): Camera {
  const zoom = clamp(c.zoom * factor, MIN_ZOOM, MAX_ZOOM);
  const w = screenToWorld(c, ax, ay, vw, vh);
  return { zoom, x: w.x - (ax - vw / 2) / zoom, y: w.y - (ay - vh / 2) / zoom };
}

/** Geser sebesar `dx,dy` piksel layar. */
export function panBy(c: Camera, dx: number, dy: number): Camera {
  return { ...c, x: c.x - dx / c.zoom, y: c.y - dy / c.zoom };
}
