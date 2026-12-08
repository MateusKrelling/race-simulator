import type { RaceState, WorldTrack } from '../state/types';
import { isInSector } from '../utils/math';

/**
 * Renders the world-scale Top-Down circuit:
 * - Grass runoff (#2d5a27) & gravel traps (#8c7d65) outside corners
 * - Curbs (zebras) on apexes & exits in GP country colors
 * - Textured dark asphalt (#262930) + rubbered-in racing line
 * - Pit lane, start/finish checkered line, grid boxes, DRS markers
 */
export function drawWorldTrack(ctx: CanvasRenderingContext2D, track: WorldTrack, S: RaceState): void {
  const pts = track.points;
  const n = pts.length;
  const tw = track.trackWidth;
  const hw = tw / 2;

  // 1. Gravel traps outside high-curvature corners
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#8c7d65';
  ctx.lineWidth = tw + 46;
  ctx.beginPath();
  let inGravel = false;
  for (let i = 0; i <= n; i++) {
    const p = pts[i % n];
    const sharp = Math.abs(p.curvature) > 0.0052;
    if (sharp) {
      const side = Math.sign(p.curvature);
      const gx = p.x - p.nx * side * 14;
      const gy = p.y - p.ny * side * 14;
      if (!inGravel) {
        ctx.moveTo(gx, gy);
        inGravel = true;
      } else {
        ctx.lineTo(gx, gy);
      }
    } else {
      inGravel = false;
    }
  }
  ctx.stroke();
  ctx.restore();

  // 2. Pit Lane asphalt (drawn before main track so it blends cleanly)
  if (track.pitLanePoints.length > 2) {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#1e2128';
    ctx.lineWidth = 24;
    ctx.beginPath();
    track.pitLanePoints.forEach(([px, py], i) => {
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.stroke();

    // Pit lane white dashed guide line
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([8, 8]);
    ctx.stroke();
    ctx.setLineDash([]);

    // Pit wall barrier separating main straight & pit lane
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    const midStart = Math.floor(track.pitLanePoints.length * 0.25);
    const midEnd = Math.floor(track.pitLanePoints.length * 0.78);
    for (let i = midStart; i <= midEnd; i++) {
      const idx = (((i - 45 / 2) * 2) % n + n) % n;
      const p = pts[Math.floor(idx)];
      const bx = p.x + p.nx * (hw + 5);
      const by = p.y + p.ny * (hw + 5);
      if (i === midStart) ctx.moveTo(bx, by);
      else ctx.lineTo(bx, by);
    }
    ctx.stroke();
    ctx.restore();
  }

  // 3. Outer shoulder / verge
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.beginPath();
  pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  ctx.closePath();

  // Dark verge border
  ctx.strokeStyle = '#1a1d24';
  ctx.lineWidth = tw + 10;
  ctx.stroke();

  // Main Asphalt (#262930, slightly darker when wet)
  ctx.strokeStyle = S.raining || S.wetness > 0.25 ? '#1f242c' : '#262930';
  ctx.lineWidth = tw;
  ctx.stroke();

  // Rubbered-in racing line (slightly darker center-apex groove)
  ctx.strokeStyle = S.raining ? 'rgba(12, 16, 24, 0.35)' : 'rgba(18, 20, 25, 0.45)';
  ctx.lineWidth = tw * 0.42;
  ctx.stroke();
  ctx.restore();

  // 4. Localized rain sheen on wetSector
  if (S.localizedRain || (S.dryingTrack && S.wetness > 0.15)) {
    ctx.save();
    ctx.strokeStyle = 'rgba(56, 148, 224, 0.22)';
    ctx.lineWidth = tw - 2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    let drawing = false;
    for (let i = 0; i <= n; i++) {
      const p = pts[i % n];
      const wet = S.localizedRain ? isInSector(p.u, track.wetSector[0], track.wetSector[1]) : true;
      if (wet) {
        if (!drawing) {
          ctx.moveTo(p.x, p.y);
          drawing = true;
        } else ctx.lineTo(p.x, p.y);
      } else {
        drawing = false;
      }
    }
    ctx.stroke();
    ctx.restore();
  }

  // 5. Crisp White Track Limit Lines (Left & Right)
  ctx.save();
  ctx.strokeStyle = 'rgba(241, 245, 249, 0.72)';
  ctx.lineWidth = 1.6;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    for (let i = 0; i <= n; i++) {
      const p = pts[i % n];
      const ex = p.x + p.nx * (hw - 2) * side;
      const ey = p.y + p.ny * (hw - 2) * side;
      if (i === 0) ctx.moveTo(ex, ey);
      else ctx.lineTo(ex, ey);
    }
    ctx.stroke();
  }
  ctx.restore();

  // 6. Curbs (Zebras) on corners
  const [c1, c2] = track.curbColors;
  ctx.save();
  for (let i = 0; i < n; i++) {
    const p = pts[i];
    if (Math.abs(p.curvature) < 0.0038) continue;
    const pNext = pts[(i + 1) % n];
    const side = Math.sign(p.curvature); // inside apex curb
    const color = Math.floor(i / 2) % 2 === 0 ? c1 : c2;
    ctx.strokeStyle = color;
    ctx.lineWidth = 4.6;
    ctx.beginPath();
    ctx.moveTo(p.x + p.nx * (hw + 0.8) * side, p.y + p.ny * (hw + 0.8) * side);
    ctx.lineTo(pNext.x + pNext.nx * (hw + 0.8) * side, pNext.y + pNext.ny * (hw + 0.8) * side);
    ctx.stroke();
  }
  ctx.restore();

  // 7. DRS Zone Markings (green line at start of DRS zone)
  ctx.save();
  for (const zone of track.drsZones) {
    const idx = Math.floor(zone.startU * n) % n;
    const p = pts[idx];
    ctx.strokeStyle = '#22c55e';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(p.x - p.nx * (hw - 2), p.y - p.ny * (hw - 2));
    ctx.lineTo(p.x + p.nx * (hw - 2), p.y + p.ny * (hw - 2));
    ctx.stroke();

    ctx.save();
    ctx.translate(p.x + p.tx * 16, p.y + p.ty * 16);
    ctx.rotate(Math.atan2(p.ty, p.tx) + Math.PI / 2);
    ctx.fillStyle = 'rgba(34, 197, 94, 0.78)';
    ctx.font = '800 11px "Barlow Semi Condensed", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('DRS', 0, 0);
    ctx.restore();
  }
  ctx.restore();

  // 8. Start/Finish Checkered Line & Grid Boxes
  const p0 = pts[0];
  const sfAngle = Math.atan2(p0.ty, p0.tx);
  ctx.save();
  ctx.translate(p0.x, p0.y);
  ctx.rotate(sfAngle);
  const sq = 4;
  const rows = Math.floor(tw / sq);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < 2; c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#f8fafc' : '#111827';
      ctx.fillRect(-sq + c * sq, -hw + r * sq, sq, sq);
    }
  }
  ctx.restore();

  // Starting grid slots behind line
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.42)';
  ctx.lineWidth = 1.4;
  for (let slot = 0; slot < 8; slot++) {
    const idx = (n - 4 - slot * 3) % n;
    const gp = pts[idx];
    const side = slot % 2 === 0 ? -1 : 1;
    const gx = gp.x + gp.nx * (hw * 0.42) * side;
    const gy = gp.y + gp.ny * (hw * 0.42) * side;
    ctx.save();
    ctx.translate(gx, gy);
    ctx.rotate(Math.atan2(gp.ty, gp.tx));
    ctx.beginPath();
    ctx.moveTo(6, -5);
    ctx.lineTo(10, -5);
    ctx.lineTo(10, 5);
    ctx.lineTo(6, 5);
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}
