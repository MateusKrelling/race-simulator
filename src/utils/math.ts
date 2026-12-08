import type { TrackPoint, WorldTrack } from '../state/types';

export const R = () => Math.random();
export const rnd = (a: number, b: number) => a + Math.random() * (b - a);
export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const pick = <T>(a: readonly T[]): T => a[Math.floor(Math.random() * a.length)];

export function normalizeAngle(a: number): number {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export function lerpAngle(a: number, b: number, t: number): number {
  const diff = normalizeAngle(b - a);
  return a + diff * t;
}

export function wrapU(u: number): number {
  return ((u % 1) + 1) % 1;
}

/**
 * Sample a WorldTrack smoothly at normalized progress u in [0, 1).
 */
export function sampleTrack(
  track: WorldTrack,
  u: number,
  lateralOffset = 0,
): { x: number; y: number; angle: number; tx: number; ty: number; nx: number; ny: number; curvature: number; idx: number } {
  const pts = track.points;
  const n = pts.length;
  const wu = wrapU(u);
  const fIdx = wu * n;
  const i0 = Math.floor(fIdx) % n;
  const i1 = (i0 + 1) % n;
  const t = fIdx - Math.floor(fIdx);

  const a = pts[i0];
  const b = pts[i1];

  const cx = lerp(a.x, b.x, t);
  const cy = lerp(a.y, b.y, t);
  let tx = lerp(a.tx, b.tx, t);
  let ty = lerp(a.ty, b.ty, t);
  const tl = Math.hypot(tx, ty) || 1;
  tx /= tl;
  ty /= tl;
  const nx = -ty;
  const ny = tx;
  const curvature = lerp(a.curvature, b.curvature, t);

  return {
    x: cx + nx * lateralOffset,
    y: cy + ny * lateralOffset,
    angle: Math.atan2(ty, tx),
    tx,
    ty,
    nx,
    ny,
    curvature,
    idx: i0,
  };
}

/**
 * Project a world (x, y) point onto the closest point on the track spline.
 * Uses local window search around hintIdx when provided for O(1) speed and loop continuity.
 */
export function worldToSpline(
  track: WorldTrack,
  x: number,
  y: number,
  hintIdx?: number,
): { u: number; lateralOffset: number; dist: number; idx: number; point: TrackPoint } {
  const pts = track.points;
  const n = pts.length;

  let bestIdx = 0;
  let bestDistSq = Infinity;

  if (hintIdx !== undefined && hintIdx >= 0 && hintIdx < n) {
    const window = 35;
    for (let offset = -window; offset <= window; offset++) {
      const idx = ((hintIdx + offset) % n + n) % n;
      const p = pts[idx];
      const dx = x - p.x;
      const dy = y - p.y;
      const dSq = dx * dx + dy * dy;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        bestIdx = idx;
      }
    }
    // Fallback to global search if car teleported or is very far
    if (bestDistSq > 90000) {
      for (let i = 0; i < n; i++) {
        const p = pts[i];
        const dx = x - p.x;
        const dy = y - p.y;
        const dSq = dx * dx + dy * dy;
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          bestIdx = i;
        }
      }
    }
  } else {
    for (let i = 0; i < n; i++) {
      const p = pts[i];
      const dx = x - p.x;
      const dy = y - p.y;
      const dSq = dx * dx + dy * dy;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        bestIdx = i;
      }
    }
  }

  // Refine along segment [bestIdx, bestIdx+1] and [bestIdx-1, bestIdx]
  const p = pts[bestIdx];
  const next = pts[(bestIdx + 1) % n];
  const segX = next.x - p.x;
  const segY = next.y - p.y;
  const segLenSq = segX * segX + segY * segY || 1;
  const proj = clamp(((x - p.x) * segX + (y - p.y) * segY) / segLenSq, 0, 1);

  const rx = p.x + segX * proj;
  const ry = p.y + segY * proj;
  const dx = x - rx;
  const dy = y - ry;
  const lateralOffset = dx * p.nx + dy * p.ny;
  const dist = Math.hypot(dx, dy);
  const u = wrapU((bestIdx + proj) / n);

  return { u, lateralOffset, dist, idx: bestIdx, point: p };
}

/**
 * Shortest signed difference between two normalized spline positions u1 -> u2 in [-0.5, 0.5].
 */
export function deltaU(fromU: number, toU: number): number {
  let d = wrapU(toU) - wrapU(fromU);
  if (d > 0.5) d -= 1;
  if (d < -0.5) d += 1;
  return d;
}

export function isInSector(u: number, startU: number, endU: number): boolean {
  const wu = wrapU(u);
  const s = wrapU(startU);
  const e = wrapU(endU);
  if (s <= e) return wu >= s && wu <= e;
  return wu >= s || wu <= e;
}
