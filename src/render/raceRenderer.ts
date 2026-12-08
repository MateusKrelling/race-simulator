import { COMP } from '../data/constants';
import type { CareerState, HelmetConfig, RaceCar, RaceState } from '../state/types';
import { clamp, lerp, rnd, wrapU } from '../utils/math';
import { drawF1Car } from './carRenderer';
import { drawWorldTrack } from './trackRenderer';

const DEFAULT_HELMET: HelmetConfig = {
  baseColor: '#e10600',
  secondaryColor: '#ffffff',
  pattern: 'classic',
  visor: 'smoke',
};

function getCarHelmet(c: RaceCar): HelmetConfig {
  if (c.d.appearance?.helmet) return c.d.appearance.helmet;
  if (c.d.helmet) return c.d.helmet;
  return DEFAULT_HELMET;
}

/**
 * Main Canvas 2D renderer supporting both:
 * - Pit Wall Mode (full circuit overview with live car positions, DRS/rain/SC status)
 * - Top-Down Driving Mode (smooth look-ahead camera, realistic F1 cars, effects, minimap, HUD)
 */
export function renderRaceCanvas(
  canvas: HTMLCanvasElement,
  S: RaceState,
  G: CareerState,
  dt: number,
  nowMs: number,
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const W = canvas.width;
  const H = canvas.height;
  const blink = Math.floor(nowMs / 260) % 2 === 0;

  if (S.mode === 'pitwall') {
    renderPitWallView(ctx, W, H, S, G, blink);
  } else {
    renderTopDownDrivingView(ctx, W, H, S, G, dt, blink);
  }
}

function renderPitWallView(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  S: RaceState,
  G: CareerState,
  blink: boolean,
): void {
  const cs = getComputedStyle(document.documentElement);
  const bg = cs.getPropertyValue('--sf').trim() || '#181e28';
  const lineCol = cs.getPropertyValue('--ln').trim() || '#2a3342';
  const txCol = cs.getPropertyValue('--tx').trim() || '#e8ecf2';

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Scale 360x260 minimap cleanly to full canvas
  const pad = 28;
  const scale = Math.min((W - pad * 2) / 360, (H - pad * 2) / 260);
  const offX = (W - 360 * scale) / 2;
  const offY = (H - 260 * scale) / 2;

  const t = S.track.minimapPoints;
  const n = t.length;

  ctx.save();
  ctx.translate(offX, offY);
  ctx.scale(scale, scale);

  // Track base
  ctx.lineWidth = 11;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = S.raining ? '#233044' : lineCol;
  ctx.beginPath();
  t.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
  ctx.closePath();
  ctx.stroke();

  // Center asphalt groove
  ctx.lineWidth = 7;
  ctx.strokeStyle = S.raining ? '#1b2638' : '#262930';
  ctx.stroke();

  // DRS zones highlight
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#22c55e';
  for (const z of S.track.drsZones) {
    const i0 = Math.floor(z.startU * n) % n;
    const i1 = Math.floor(z.endU * n) % n;
    ctx.beginPath();
    let cur = i0;
    let steps = 0;
    ctx.moveTo(t[cur][0], t[cur][1]);
    while (cur !== i1 && steps < n) {
      cur = (cur + 1) % n;
      ctx.lineTo(t[cur][0], t[cur][1]);
      steps++;
    }
    ctx.stroke();
  }

  // Localized rain sector highlight
  if (S.localizedRain) {
    const [ws, we] = S.track.wetSector;
    const i0 = Math.floor(ws * n) % n;
    const i1 = Math.floor(we * n) % n;
    ctx.lineWidth = 8;
    ctx.strokeStyle = 'rgba(56, 148, 224, 0.5)';
    ctx.beginPath();
    let cur = i0;
    let steps = 0;
    ctx.moveTo(t[cur][0], t[cur][1]);
    while (cur !== i1 && steps < n) {
      cur = (cur + 1) % n;
      ctx.lineTo(t[cur][0], t[cur][1]);
      steps++;
    }
    ctx.stroke();
  }

  // Start/finish line
  {
    const a = t[0];
    const b = t[4];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const l = Math.hypot(dx, dy) || 1;
    ctx.lineWidth = 3;
    ctx.strokeStyle = txCol;
    ctx.beginPath();
    ctx.moveTo(a[0] - (dy / l) * 8, a[1] + (dx / l) * 8);
    ctx.lineTo(a[0] + (dy / l) * 8, a[1] - (dx / l) * 8);
    ctx.stroke();
  }

  // Safety car marker if deployed
  if (S.scMode === 'sc') {
    const q = t[Math.floor(wrapU(S.scCarP) * n)];
    ctx.beginPath();
    ctx.arc(q[0], q[1], 5.5, 0, Math.PI * 2);
    ctx.fillStyle = blink ? '#facc15' : '#ea580c';
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = '#000';
    ctx.stroke();
  }

  // Cars (player drawn last on top)
  const ordered = S.cars.slice().sort((a, b) => (a.d.isP ? 1 : 0) - (b.d.isP ? 1 : 0));
  for (const c of ordered) {
    if (c.dnf) continue;
    const f = wrapU(c.p) * n;
    const i0 = Math.floor(f) % n;
    const i1 = (i0 + 1) % n;
    const frac = f - Math.floor(f);
    const x = lerp(t[i0][0], t[i1][0], frac);
    const y = lerp(t[i0][1], t[i1][1], frac);
    const team = G.T[c.d.t];

    ctx.beginPath();
    ctx.arc(x, y, c.d.isP ? 6.2 : 4.1, 0, Math.PI * 2);
    ctx.fillStyle = team ? team.livery.primary : '#888';
    ctx.fill();

    if (c.d.isP) {
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#38d1b4';
      ctx.stroke();
    } else {
      ctx.lineWidth = 0.8;
      ctx.strokeStyle = 'rgba(0,0,0,0.5)';
      ctx.stroke();
    }
  }

  ctx.restore();

  // Mode badge & Flag banner overlay
  drawTopBanner(ctx, W, S);
}

function renderTopDownDrivingView(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  S: RaceState,
  G: CareerState,
  dt: number,
  blink: boolean,
): void {
  const phys = S.phys;
  const pl = S.pl;

  // Smooth camera with velocity look-ahead for clear corner anticipation
  const lookAhead = clamp(phys.speed * 0.34, 0, 105);
  const targetCamX = phys.x + Math.cos(phys.angle) * lookAhead;
  const targetCamY = phys.y + Math.sin(phys.angle) * lookAhead;
  const camLerp = clamp(dt * 8.5, 0, 1);
  S.camX = lerp(S.camX, targetCamX, camLerp);
  S.camY = lerp(S.camY, targetCamY, camLerp);

  // Wide, readable Top-Down zoom so upcoming corners are always clearly visible
  const targetZoom = clamp(1.3 - (phys.speed / 320) * 0.28, 1.02, 1.3);
  S.camZoom = lerp(S.camZoom, targetZoom, clamp(dt * 4, 0, 1));

  // 1. Grass background (#2d5a27)
  ctx.fillStyle = S.raining ? '#234720' : '#2d5a27';
  ctx.fillRect(0, 0, W, H);

  ctx.save();
  ctx.translate(W / 2, H / 2);
  ctx.scale(S.camZoom, S.camZoom);
  ctx.translate(-S.camX, -S.camY);

  // Subtle mowed grass stripes in world space
  ctx.fillStyle = 'rgba(255, 255, 255, 0.025)';
  const stripeW = 48;
  const startStripe = Math.floor((S.camX - W) / (stripeW * 2)) * stripeW * 2;
  for (let sx = startStripe; sx < S.camX + W; sx += stripeW * 2) {
    ctx.fillRect(sx, S.camY - H, stripeW, H * 2);
  }

  // 2. World Track
  drawWorldTrack(ctx, S.track, S);

  // 3. Skid Marks
  for (const m of S.skidMarks) {
    ctx.strokeStyle = m.color;
    ctx.globalAlpha = m.alpha;
    ctx.lineWidth = m.width;
    ctx.beginPath();
    ctx.moveTo(m.x1, m.y1);
    ctx.lineTo(m.x2, m.y2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // 4. Rain spray particles for all nearby cars when raining
  if (S.raining) {
    for (const c of S.cars) {
      if (c.dnf || c.pit > 0) continue;
      if (Math.hypot(c.wx - S.camX, c.wy - S.camY) > 420) continue;
      if (Math.random() < 0.55) {
        const bx = c.wx - Math.cos(c.wAngle) * 14 + rnd(-3, 3);
        const by = c.wy - Math.sin(c.wAngle) * 14 + rnd(-3, 3);
        S.particles.push({
          x: bx,
          y: by,
          vx: -Math.cos(c.wAngle) * 45 + rnd(-12, 12),
          vy: -Math.sin(c.wAngle) * 45 + rnd(-12, 12),
          life: 0.35,
          maxLife: 0.35,
          size: rnd(2.5, 5.5),
          color: 'rgba(186, 224, 255, 0.42)',
        });
      }
    }
  }

  // Update & draw particles
  for (let i = S.particles.length - 1; i >= 0; i--) {
    const p = S.particles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
    if (p.life <= 0) {
      S.particles.splice(i, 1);
      continue;
    }
    ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // 5. Draw Safety Car in world if active
  if (S.scMode === 'sc') {
    const pts = S.track.points;
    const scIdx = Math.floor(wrapU(S.scCarP) * pts.length) % pts.length;
    const sp = pts[scIdx];
    drawSafetyCar(ctx, sp.x, sp.y, Math.atan2(sp.ty, sp.tx), blink);
  }

  // 6. Draw all cars (cull far off-screen bots for crisp 60 FPS)
  const viewRadius = Math.hypot(W, H) / S.camZoom + 120;
  for (const c of S.cars) {
    if (c.dnf) continue;
    if (!c.d.isP && Math.hypot(c.wx - S.camX, c.wy - S.camY) > viewRadius) continue;

    const team = G.T[c.d.t];
    const rainLight = Boolean(
      blink && (S.raining || S.scMode !== 'none' || (c.d.isP && S.ctl.ba === 0 && !phys.ersActive)),
    );

    drawF1Car(ctx, {
      x: c.wx,
      y: c.wy,
      angle: c.wAngle,
      livery: team.livery,
      compound: c.cp,
      steerAngle: c.wSteer,
      drsOpen: c.drsOpen,
      rainLightBlink: rainLight,
      helmet: getCarHelmet(c),
      carNumber: c.d.num,
      wingDamage: c.wingDamage,
      isPlayer: Boolean(c.d.isP),
    });
  }

  ctx.restore();

  // 7. Raindrop screen overlay when raining
  if (S.raining) {
    ctx.save();
    ctx.strokeStyle = 'rgba(186, 224, 255, 0.35)';
    ctx.lineWidth = 1.2;
    const tShift = (Date.now() * 0.45) % 40;
    ctx.beginPath();
    for (let i = 0; i < 42; i++) {
      const rx = ((i * 97 + tShift * 2.5) % (W + 40)) - 20;
      const ry = ((i * 53 + tShift * 5) % (H + 40)) - 20;
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 4, ry + 11);
    }
    ctx.stroke();
    ctx.restore();
  }

  // 8. Corner Minimap (discrete in top-right)
  drawCornerMinimap(ctx, W, S, G);

  // 9. On-Canvas Racing Telemetry HUD (Speed, Gear, ERS, DRS, Tires, Pit status)
  drawDrivingTelemetry(ctx, W, H, S, pl);

  // 10. Top Flag / Safety Car Banner
  drawTopBanner(ctx, W, S);
}

function drawSafetyCar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  blink: boolean,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = '#0f766e';
  ctx.beginPath();
  ctx.roundRect(-12, -5.5, 24, 11, 3);
  ctx.fill();
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(-4, -4, 9, 8);
  // Flashing roof light bar
  ctx.fillStyle = blink ? '#facc15' : '#22c55e';
  ctx.fillRect(-1.5, -4.5, 3, 9);
  ctx.restore();
}

function drawCornerMinimap(
  ctx: CanvasRenderingContext2D,
  W: number,
  S: RaceState,
  G: CareerState,
): void {
  const mw = 132;
  const mh = 96;
  const mx = W - mw - 12;
  const my = 12;

  ctx.save();
  ctx.fillStyle = 'rgba(15, 20, 28, 0.78)';
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(mx, my, mw, mh, 8);
  ctx.fill();
  ctx.stroke();

  const sx = (mw - 16) / 360;
  const sy = (mh - 16) / 260;
  const sc = Math.min(sx, sy);
  const ox = mx + (mw - 360 * sc) / 2;
  const oy = my + (mh - 260 * sc) / 2;

  const t = S.track.minimapPoints;
  const n = t.length;

  ctx.translate(ox, oy);
  ctx.scale(sc, sc);

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
  ctx.lineWidth = 9;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  t.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
  ctx.closePath();
  ctx.stroke();

  for (const c of S.cars) {
    if (c.dnf) continue;
    const q = t[Math.floor(wrapU(c.p) * n)];
    const team = G.T[c.d.t];
    ctx.beginPath();
    ctx.arc(q[0], q[1], c.d.isP ? 10 : 6, 0, Math.PI * 2);
    ctx.fillStyle = c.d.isP ? '#38d1b4' : team ? team.livery.primary : '#fff';
    ctx.fill();
  }

  ctx.restore();
}

function drawDrivingTelemetry(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  S: RaceState,
  pl: RaceCar,
): void {
  const phys = S.phys;
  const kmh = Math.round(phys.speed * 1.2);
  const gearLabel = phys.gear === 0 ? 'R' : String(phys.gear);
  const comp = COMP[pl.cp];

  // Bottom-left telemetry pill
  const bx = 12;
  const by = H - 78;
  const bw = 248;
  const bh = 66;

  ctx.save();
  ctx.fillStyle = 'rgba(15, 20, 28, 0.84)';
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(bx, by, bw, bh, 8);
  ctx.fill();
  ctx.stroke();

  // RPM bar
  const rpmW = bw - 20;
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(bx + 10, by + 8, rpmW, 5);
  ctx.fillStyle = phys.rpm > 0.88 ? '#ef4444' : phys.rpm > 0.7 ? '#f59e0b' : '#38d1b4';
  ctx.fillRect(bx + 10, by + 8, rpmW * phys.rpm, 5);

  // Speed & Gear
  ctx.fillStyle = '#f8fafc';
  ctx.font = '800 24px "JetBrains Mono", monospace';
  ctx.fillText(String(kmh).padStart(3, ' '), bx + 12, by + 42);
  ctx.font = '600 10px "Barlow Semi Condensed", sans-serif';
  ctx.fillStyle = '#94a3b8';
  ctx.fillText('KM/H', bx + 62, by + 42);

  // Gear box
  ctx.fillStyle = '#262f3f';
  ctx.beginPath();
  ctx.roundRect(bx + 96, by + 20, 26, 26, 4);
  ctx.fill();
  ctx.fillStyle = '#38d1b4';
  ctx.font = '800 17px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText(gearLabel, bx + 109, by + 39);
  ctx.textAlign = 'left';

  // ERS Bar
  ctx.fillStyle = '#94a3b8';
  ctx.font = '700 10px "Barlow Semi Condensed", sans-serif';
  ctx.fillText(`ERS ${Math.round(pl.bt)}%`, bx + 132, by + 28);
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(bx + 132, by + 32, 62, 7);
  ctx.fillStyle = phys.ersActive ? '#facc15' : '#38d1b4';
  ctx.fillRect(bx + 132, by + 32, (62 * pl.bt) / 100, 7);

  // DRS Badge
  ctx.fillStyle = phys.drsActive ? '#22c55e' : 'rgba(255,255,255,0.12)';
  ctx.beginPath();
  ctx.roundRect(bx + 200, by + 21, 38, 20, 4);
  ctx.fill();
  ctx.fillStyle = phys.drsActive ? '#052e16' : '#94a3b8';
  ctx.font = '800 11px "Barlow Semi Condensed", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('DRS', bx + 219, by + 35);
  ctx.textAlign = 'left';

  // Bottom status line: Tire compound, wear (hidden if telemetry blind), temp, fuel
  const wearStr =
    S.telemetryBlindLaps > 0 ? '??%' : `${Math.round(100 - pl.w)}%`;
  ctx.fillStyle = comp.color;
  ctx.beginPath();
  ctx.arc(bx + 16, by + 55, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '600 11px "Barlow Semi Condensed", sans-serif';
  ctx.fillText(
    `${comp.n} ${wearStr}  •  ${Math.round(pl.tireTemp)}°C  •  Comb. ${Math.round(pl.fuel)}%`,
    bx + 26,
    by + 59,
  );

  // Bottom-right alerts (Slipstream, Pit requested, Wing damage, Penalty)
  const badges: { text: string; bg: string; fg: string }[] = [];
  if (phys.slipstream > 0.25) badges.push({ text: 'VÁCUO', bg: '#0284c7', fg: '#fff' });
  if (S.pitRequested) badges.push({ text: 'BOX AGENDADO', bg: '#f59e0b', fg: '#111' });
  if (pl.wingDamage > 0) badges.push({ text: 'ASA DANIFICADA', bg: '#ea580c', fg: '#fff' });
  if (pl.penaltySec > 0) badges.push({ text: `PENALIDADE +${pl.penaltySec}s`, bg: '#dc2626', fg: '#fff' });
  if (phys.offTrack) badges.push({ text: 'FORA DA PISTA', bg: '#b45309', fg: '#fff' });

  let rx = W - 12;
  for (const b of badges) {
    ctx.font = '800 11px "Barlow Semi Condensed", sans-serif';
    const tw = ctx.measureText(b.text).width + 14;
    rx -= tw;
    ctx.fillStyle = b.bg;
    ctx.beginPath();
    ctx.roundRect(rx, H - 34, tw, 22, 4);
    ctx.fill();
    ctx.fillStyle = b.fg;
    ctx.fillText(b.text, rx + 7, H - 19);
    rx -= 6;
  }

  ctx.restore();
}

function drawTopBanner(ctx: CanvasRenderingContext2D, W: number, S: RaceState): void {
  let label = '';
  let bg = '';
  let fg = '#111';

  if (S.mode === 'driving' && S.phys.awaitingInput) {
    label = 'PILOTO AUTOMÁTICO ATIVO — PRESSIONE W / A / S / D PARA ASSUMIR O VOLANTE';
    bg = '#38d1b4';
    fg = '#0b1117';
  } else if (S.scMode === 'sc') {
    label = 'SAFETY CAR NA PISTA — RITMO REDUZIDO';
    bg = '#facc15';
  } else if (S.scMode === 'vsc') {
    label = 'VIRTUAL SAFETY CAR (VSC) — -30% VELOCIDADE';
    bg = '#f59e0b';
  } else if (S.flag > 0) {
    label = 'BANDEIRA AMARELA — SEM ULTRAPASSAGENS';
    bg = '#eab308';
  } else if (S.engineOverheatLaps > 0) {
    label = 'ALERTA: MOTOR SUPERAQUECENDO';
    bg = '#ef4444';
    fg = '#fff';
  }

  if (!label) return;
  ctx.save();
  ctx.font = '800 12px "Barlow Semi Condensed", sans-serif';
  const tw = ctx.measureText(label).width + 24;
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.roundRect((W - tw) / 2, 10, tw, 24, 5);
  ctx.fill();
  ctx.fillStyle = fg;
  ctx.textAlign = 'center';
  ctx.fillText(label, W / 2, 26);
  ctx.restore();
}
