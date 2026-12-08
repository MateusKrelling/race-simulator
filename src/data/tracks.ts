import type { Category, DrsZone, TrackPoint, WorldTrack } from '../state/types';
import { clamp, wrapU } from '../utils/math';

// [GP Name, trackSeed, laps, abrasiveness, overtakingFactor]
export type GPInfo = [string, number, number, number, number];

export const CAL: Record<Category, GPInfo[]> = {
  F2: [
    ['Bahrein', 1, 57, 1.15, 1.1],
    ['Austrália', 2, 58, 0.95, 0.9],
    ['Japão', 3, 53, 1.05, 0.8],
    ['Mônaco', 4, 71, 0.85, 0.5],
    ['Espanha', 5, 66, 1.1, 0.8],
    ['Canadá', 6, 70, 0.9, 1.1],
    ['Inglaterra', 7, 52, 1.1, 1],
    ['Bélgica', 8, 50, 1, 1.15],
    ['Itália', 9, 53, 0.9, 1.2],
    ['Brasil', 10, 71, 1, 1.1],
  ],
  F1: [
    ['Bahrein', 1, 57, 1.15, 1.1],
    ['Arábia Saudita', 11, 50, 0.95, 1.1],
    ['Austrália', 2, 58, 0.95, 0.9],
    ['Japão', 3, 53, 1.05, 0.8],
    ['China', 12, 56, 1, 1],
    ['EUA (Miami)', 13, 57, 1, 0.9],
    ['Itália (Ímola)', 14, 63, 0.95, 0.6],
    ['Mônaco', 4, 71, 0.85, 0.5],
    ['Canadá', 6, 70, 0.9, 1.1],
    ['Espanha', 5, 66, 1.1, 0.8],
    ['Áustria', 15, 71, 1, 1.2],
    ['Inglaterra', 7, 52, 1.1, 1],
    ['Hungria', 16, 70, 1, 0.6],
    ['Bélgica', 8, 50, 1, 1.15],
    ['Holanda', 17, 70, 1.1, 0.7],
    ['Itália (Monza)', 9, 53, 0.9, 1.2],
    ['Azerbaijão', 18, 51, 0.9, 1.1],
    ['Singapura', 19, 62, 1, 0.6],
    ['EUA (Austin)', 20, 56, 1.1, 1],
    ['México', 21, 71, 0.9, 1],
    ['Brasil', 10, 71, 1, 1.1],
    ['Abu Dhabi', 22, 58, 0.95, 1.1],
  ],
};

const TRK = [
  '6,50 30,50 56,50 68,50 74,46 70,41 62,41 58,36 64,32 72,32 78,26 72,20 62,22 52,28 46,24 38,16 28,14 22,20 28,26 22,32 14,34 8,40 6,46',
  '12,44 34,50 58,50 74,44 80,34 76,24 68,18 58,16 50,22 42,18 32,12 22,14 16,22 20,30 14,36',
  '10,46 38,46 66,46 78,44 84,38 80,31 72,30 66,24 72,18 80,14 72,9 58,10 48,16 40,11 30,12 24,18 30,24 22,29 14,33 10,40',
  '10,40 34,42 44,40 52,34 60,34 68,28 76,30 84,24 80,16 70,14 62,18 54,14 46,16 40,10 30,12 24,18 30,24 22,28 14,32',
  '8,16 30,14 52,14 74,14 82,18 80,26 72,28 66,24 58,28 62,36 70,40 62,46 50,44 42,50 30,48 24,40 30,34 22,28 14,28 10,22',
  '8,34 20,32 34,30 44,26 52,22 62,20 74,18 86,16 92,20 88,26 78,28 66,32 58,36 66,40 76,42 88,44 94,48 86,52 70,50 52,48 36,46 24,44 14,42',
  '10,40 20,34 30,30 40,36 50,34 60,26 70,22 80,26 88,34 84,42 74,44 66,40 58,46 46,50 34,46 26,50 16,48',
  '8,38 14,32 24,28 34,22 46,14 60,10 74,10 86,14 92,22 86,28 76,28 66,34 56,40 44,46 32,50 20,48 12,44',
  '8,16 30,14 56,12 78,12 92,16 96,24 88,30 76,28 70,36 60,40 44,44 30,48 14,52 8,46 14,40 22,36 16,30 10,24',
  '10,44 28,48 48,46 62,40 70,32 66,24 56,20 48,26 40,22 34,14 24,12 14,18 18,26 26,30 20,36 12,38',
];

const CURB_THEMES: Record<number, [string, string]> = {
  1: ['#ce1126', '#ffffff'], // Bahrain
  2: ['#00843d', '#ffcd00'], // Australia
  3: ['#bc002d', '#ffffff'], // Japan
  4: ['#ce1126', '#ffffff'], // Monaco
  5: ['#aa151b', '#f1bf00'], // Spain
  6: ['#d80621', '#ffffff'], // Canada
  7: ['#c8102e', '#ffffff'], // Silverstone
  8: ['#ed2939', '#fae042'], // Spa
  9: ['#009246', '#ce2b37'], // Monza
  10: ['#009b3a', '#fedf00'], // Brazil
  11: ['#006c35', '#ffffff'], // Saudi
  13: ['#00b4d8', '#ff4d6d'], // Miami
  14: ['#009246', '#ce2b37'], // Imola
  15: ['#ed2939', '#ffffff'], // Austria
  17: ['#ff6b00', '#ffffff'], // Zandvoort
  20: ['#b22234', '#ffffff'], // Austin
  21: ['#006847', '#ce1126'], // Mexico
  22: ['#0090ff', '#ffffff'], // Abu Dhabi
};

function gen(sd: number): [number, number][] {
  let z = sd * 9301 + 49297;
  const rr = () => (z = (z * 9301 + 49297) % 233280) / 233280;
  const n = 16;
  const v: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    const a = (6.2832 * i) / n + rr() * 0.25;
    const q = 0.62 + rr() * 0.55;
    v.push([50 + 44 * Math.cos(a) * q * 1.1, 30 + 23 * Math.sin(a) * q * 1.2]);
  }
  const i0 = Math.floor(rr() * n);
  const A = v[i0];
  const B = v[(i0 + 3) % n];
  v[(i0 + 1) % n] = [A[0] + (B[0] - A[0]) / 3, A[1] + (B[1] - A[1]) / 3];
  v[(i0 + 2) % n] = [A[0] + ((B[0] - A[0]) * 2) / 3, A[1] + ((B[1] - A[1]) * 2) / 3];
  return v;
}

export function track2Minimap(sd: number): [number, number][] {
  const P: [number, number][] =
    sd <= 10
      ? TRK[sd - 1].split(' ').map((s) => s.split(',').map(Number) as [number, number])
      : gen(sd);
  const n = P.length;
  const o: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    const a = P[(i + n - 1) % n];
    const b = P[i];
    const c = P[(i + 1) % n];
    const la = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1;
    const lc = Math.hypot(c[0] - b[0], c[1] - b[1]) || 1;
    const r = Math.min(2.2, 0.45 * la, 0.45 * lc);
    const s: [number, number] = [b[0] + ((a[0] - b[0]) * r) / la, b[1] + ((a[1] - b[1]) * r) / la];
    const e: [number, number] = [b[0] + ((c[0] - b[0]) * r) / lc, b[1] + ((c[1] - b[1]) * r) / lc];
    for (let k = 0; k <= 8; k++) {
      const t = k / 8;
      const u = 1 - t;
      o.push([u * u * s[0] + 2 * u * t * b[0] + t * t * e[0], u * u * s[1] + 2 * u * t * b[1] + t * t * e[1]]);
    }
  }
  const m = o.length;
  const L: number[] = [0];
  for (let i = 1; i <= m; i++) {
    const a = o[i - 1];
    const b = o[i % m];
    L.push(L[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const N = 300;
  const r: [number, number][] = [];
  let j = 0;
  for (let i = 0; i < N; i++) {
    const s = (L[m] * i) / N;
    while (L[j + 1] < s && j < m - 1) j++;
    const a = o[j];
    const b = o[(j + 1) % m];
    const u = (s - L[j]) / (L[j + 1] - L[j] || 1);
    r.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]);
  }
  const xs = r.map((a) => a[0]);
  const ys = r.map((a) => a[1]);
  const x0 = Math.min(...xs);
  const x1 = Math.max(...xs);
  const y0 = Math.min(...ys);
  const y1 = Math.max(...ys);
  const k = Math.min(320 / (x1 - x0 || 1), 220 / (y1 - y0 || 1));
  return r.map((a) => [
    20 + (a[0] - x0) * k + (320 - (x1 - x0) * k) / 2,
    20 + (a[1] - y0) * k + (220 - (y1 - y0) * k) / 2,
  ]);
}

/**
 * Builds a high-resolution world-scale track from the spline.
 * Scale: 1 world unit ≈ 0.25 meters -> car ~22u long x 8.5u wide, track ~66u wide (~16.5m).
 * Total track length ~11,500 world units (~2.9km scaled for engaging ~28-35s Top-Down laps).
 */
export function buildWorldTrack(seed: number, name: string): WorldTrack {
  const mini = track2Minimap(seed);

  // Upsample smoothly to 600 points and scale up to world space (~6,400u perimeter -> ~16-18s real-time lap)
  const rawScale = 10.5;
  const N = 600;
  const rawPts: [number, number][] = [];
  for (let i = 0; i < N; i++) {
    const f = (i / N) * mini.length;
    const i0 = Math.floor(f) % mini.length;
    const i1 = (i0 + 1) % mini.length;
    const t = f - Math.floor(f);
    rawPts.push([
      (mini[i0][0] + (mini[i1][0] - mini[i0][0]) * t) * rawScale,
      (mini[i0][1] + (mini[i1][1] - mini[i0][1]) * t) * rawScale,
    ]);
  }

  // Light Laplacian smoothing passes so corners feel silky smooth at 60 FPS
  let pts2d = rawPts;
  for (let pass = 0; pass < 3; pass++) {
    const next: [number, number][] = [];
    for (let i = 0; i < N; i++) {
      const prev = pts2d[(i - 1 + N) % N];
      const curr = pts2d[i];
      const nxt = pts2d[(i + 1) % N];
      next.push([prev[0] * 0.2 + curr[0] * 0.6 + nxt[0] * 0.2, prev[1] * 0.2 + curr[1] * 0.6 + nxt[1] * 0.2]);
    }
    pts2d = next;
  }

  // Compute cumulative arc length, tangents, normals, and curvature
  const points: TrackPoint[] = [];
  let totalLength = 0;
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;

  for (let i = 0; i < N; i++) {
    const prev = pts2d[(i - 1 + N) % N];
    const curr = pts2d[i];
    const nxt = pts2d[(i + 1) % N];
    if (i > 0) {
      totalLength += Math.hypot(curr[0] - prev[0], curr[1] - prev[1]);
    }
    const dx = nxt[0] - prev[0];
    const dy = nxt[1] - prev[1];
    const len = Math.hypot(dx, dy) || 1;
    const tx = dx / len;
    const ty = dy / len;
    const nx = -ty;
    const ny = tx;

    // Curvature via angle change over 4-step window
    const pBack = pts2d[(i - 4 + N) % N];
    const pFwd = pts2d[(i + 4) % N];
    const a1 = Math.atan2(curr[1] - pBack[1], curr[0] - pBack[0]);
    const a2 = Math.atan2(pFwd[1] - curr[1], pFwd[0] - curr[0]);
    let da = a2 - a1;
    while (da > Math.PI) da -= Math.PI * 2;
    while (da < -Math.PI) da += Math.PI * 2;
    const segDist = Math.hypot(pFwd[0] - pBack[0], pFwd[1] - pBack[1]) || 1;
    const curvature = clamp(da / segDist, -0.025, 0.025);

    minX = Math.min(minX, curr[0]);
    maxX = Math.max(maxX, curr[0]);
    minY = Math.min(minY, curr[1]);
    maxY = Math.max(maxY, curr[1]);

    points.push({
      x: curr[0],
      y: curr[1],
      tx,
      ty,
      nx,
      ny,
      curvature,
      s: totalLength,
      u: i / N,
    });
  }
  totalLength += Math.hypot(pts2d[0][0] - pts2d[N - 1][0], pts2d[0][1] - pts2d[N - 1][1]);

  // Identify 2 straightest sections for DRS zones
  const straightMask = points.map((p) => Math.abs(p.curvature) < 0.0022);
  const runs: { start: number; len: number }[] = [];
  let curStart = -1;
  for (let i = 0; i < N; i++) {
    if (straightMask[i] && curStart === -1) curStart = i;
    else if (!straightMask[i] && curStart !== -1) {
      runs.push({ start: curStart, len: i - curStart });
      curStart = -1;
    }
  }
  if (curStart !== -1) runs.push({ start: curStart, len: N - curStart });
  runs.sort((a, b) => b.len - a.len);

  const drsZones: DrsZone[] = [];
  for (const run of runs) {
    if (drsZones.length >= 2) break;
    if (run.len < 22) continue;
    const startU = wrapU((run.start + 4) / N);
    const endU = wrapU((run.start + run.len - 4) / N);
    const detectionU = wrapU(startU - 0.04);
    drsZones.push({ startU, endU, detectionU });
  }
  if (drsZones.length === 0) {
    drsZones.push({ startU: 0.01, endU: 0.11, detectionU: 0.96 });
  }

  // Pit lane runs parallel to main straight near u in [0.92..1.0..0.06]
  const trackWidth = seed === 4 ? 50 : 62; // Monaco is tighter!
  const pitLanePoints: [number, number][] = [];
  for (let k = -45; k <= 35; k += 2) {
    const idx = ((k % N) + N) % N;
    const p = points[idx];
    const blend = k < -33 ? (k + 45) / 12 : k > 23 ? (35 - k) / 12 : 1;
    const offset = (trackWidth * 0.85) * blend;
    pitLanePoints.push([p.x + p.nx * offset, p.y + p.ny * offset]);
  }

  // Wet sector for localized rain events (30% of circuit)
  const wetStart = ((seed * 0.27) % 0.65) + 0.15;
  const wetSector: [number, number] = [wetStart, wrapU(wetStart + 0.32)];

  return {
    seed,
    name,
    minimapPoints: mini,
    points,
    totalLength,
    trackWidth,
    drsZones,
    curbColors: CURB_THEMES[seed] || ['#e10600', '#ffffff'],
    pitLanePoints,
    wetSector,
    bounds: { minX: minX - 260, maxX: maxX + 260, minY: minY - 260, maxY: maxY + 260 },
  };
}
