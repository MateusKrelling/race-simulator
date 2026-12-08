import { COMP } from '../data/constants';
import type { CareerState, RaceCar, RaceState } from '../state/types';
import {
  clamp,
  deltaU,
  isInSector,
  normalizeAngle,
  rnd,
  sampleTrack,
  worldToSpline,
  wrapU,
} from '../utils/math';

export interface InputState {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
  ers: boolean;
}

export const keys: InputState = {
  up: false,
  down: false,
  left: false,
  right: false,
  ers: false,
};

const BASE_TOP_SPEED = 455; // world units/sec (~330 km/h)
const MAX_STEER_ANGLE = 0.44; // radians (~25 deg)

/**
 * Initialize Top-Down physics state seamlessly from the player's current spline progress S.pl.p.
 */
export function enterDrivingMode(S: RaceState): void {
  S.speed = 1;
  S.mode = 'driving';

  const pl = S.pl;
  const sample = sampleTrack(S.track, pl.p, pl.lateralLane * (S.track.trackWidth * 0.32));
  // Match current sim speed to world units/sec
  const worldSpeed = clamp(pl.v * 10 * S.track.totalLength, 140, BASE_TOP_SPEED);

  S.phys = {
    x: sample.x,
    y: sample.y,
    vx: Math.cos(sample.angle) * worldSpeed,
    vy: Math.sin(sample.angle) * worldSpeed,
    angle: sample.angle,
    speed: worldSpeed,
    steerAngle: 0,
    angularVel: 0,
    drsActive: pl.drsOpen,
    ersActive: S.ctl.ba === 2 && pl.bt > 5,
    slipstream: 0,
    offTrack: false,
    onCurb: false,
    surface: 'asphalt',
    braking: false,
    lockingUp: false,
    gear: Math.max(1, Math.min(8, Math.round((worldSpeed / BASE_TOP_SPEED) * 8))),
    rpm: 0.72,
    lateralOffset: pl.lateralLane * (S.track.trackWidth * 0.32),
    lastSplineIdx: sample.idx,
  };

  S.camX = sample.x;
  S.camY = sample.y;
  S.camZoom = 1.45;
}

/**
 * Convert current Top-Down world position back to spline progress S.pl.p cleanly.
 */
export function exitDrivingMode(S: RaceState): void {
  const proj = worldToSpline(S.track, S.phys.x, S.phys.y, S.phys.lastSplineIdx);
  const pl = S.pl;
  const du = deltaU(pl.p, proj.u);
  pl.p = Math.max(-0.5, pl.p + du);
  pl.lap = Math.floor(pl.p);
  pl.lateralLane = clamp(proj.lateralOffset / (S.track.trackWidth * 0.35), -0.9, 0.9);
  S.mode = 'pitwall';
}

function isTrackWetAt(S: RaceState, u: number): boolean {
  if (S.raining) return true;
  if (S.localizedRain) return isInSector(u, S.track.wetSector[0], S.track.wetSector[1]);
  return S.wetness > 0.35;
}

function isInDrsZone(S: RaceState, u: number): boolean {
  return S.track.drsZones.some((z) => isInSector(u, z.startU, z.endU));
}

function findCarAhead(S: RaceState, pl: RaceCar): { car: RaceCar; gapSec: number } | null {
  let best: RaceCar | null = null;
  let bestGapP = Infinity;
  for (const c of S.cars) {
    if (c === pl || c.dnf || c.pit > 0) continue;
    const dp = c.p - pl.p;
    if (dp > 0.0005 && dp < bestGapP) {
      bestGapP = dp;
      best = c;
    }
  }
  if (!best) return null;
  return { car: best, gapSec: bestGapP * 80 };
}

/**
 * Steps the realistic 2D Top-Down F1 physics for the player car at fixed dt (1/60s).
 */
export function stepPlayerPhysics(
  S: RaceState,
  G: CareerState,
  dt: number,
  onPitTrigger: () => void,
  onPenaltyWarning: (type: 'cut' | 'collision') => void,
): void {
  const pl = S.pl;
  const phys = S.phys;
  const team = G.T[G.ti];
  const comp = COMP[pl.cp];

  // If player is in the pit box, auto-guide along pit lane
  if (pl.pit > 0) {
    const sample = sampleTrack(S.track, pl.p, S.track.trackWidth * 0.85);
    phys.x = sample.x;
    phys.y = sample.y;
    phys.angle = sample.angle;
    phys.speed = 95;
    phys.vx = Math.cos(sample.angle) * phys.speed;
    phys.vy = Math.sin(sample.angle) * phys.speed;
    phys.steerAngle = 0;
    phys.drsActive = false;
    phys.braking = false;
    phys.lockingUp = false;
    phys.gear = 2;
    phys.rpm = 0.45;
    phys.lastSplineIdx = sample.idx;
    return;
  }

  // Project onto track to determine surface, curbs, wet sector, DRS
  const proj = worldToSpline(S.track, phys.x, phys.y, phys.lastSplineIdx);
  phys.lastSplineIdx = proj.idx;
  phys.lateralOffset = proj.lateralOffset;

  const halfW = S.track.trackWidth / 2;
  const absLat = Math.abs(proj.lateralOffset);
  const inSharpCorner = Math.abs(proj.point.curvature) > 0.0045;

  if (absLat <= halfW - 3) {
    phys.surface = 'asphalt';
    phys.offTrack = false;
    phys.onCurb = false;
  } else if (absLat <= halfW + 5) {
    phys.surface = 'curb';
    phys.offTrack = false;
    phys.onCurb = true;
  } else {
    phys.surface = inSharpCorner ? 'gravel' : 'grass';
    phys.offTrack = true;
    phys.onCurb = false;
  }

  const wetHere = isTrackWetAt(S, proj.u);

  // Car attribute scaling from G.T[G.ti]
  const motorFactor = 0.91 + (team.m / 100) * 0.16; // m: top speed & high-speed accel
  const aeroFactor = 0.88 + (team.ae / 100) * 0.22; // ae: lateral cornering grip
  const suspFactor = 0.88 + (team.su / 100) * 0.2; // su: curb tolerance & tire wear
  const fuelWeightPenalty = 1 - (pl.fuel / 100) * 0.038; // lighter car = faster

  // Wing damage penalty
  const wingGripPenalty = 1 - pl.wingDamage * 0.38;
  const wingDragPenalty = 1 - pl.wingDamage * 0.05;

  // Slipstream & DRS detection
  const ahead = findCarAhead(S, pl);
  const onStraight = Math.abs(proj.point.curvature) < 0.003;
  if (ahead && ahead.gapSec < 1.1 && onStraight) {
    phys.slipstream = clamp(1 - ahead.gapSec / 1.1, 0, 1);
  } else {
    phys.slipstream = Math.max(0, phys.slipstream - dt * 2.5);
  }

  const drsAllowed =
    pl.lap >= 2 &&
    !S.raining &&
    S.flag <= 0 &&
    S.scMode === 'none' &&
    isInDrsZone(S, proj.u) &&
    ahead !== null &&
    ahead.gapSec <= 1.05;
  phys.drsActive = drsAllowed;
  pl.drsOpen = drsAllowed;

  // ERS boost (Space key or HUD toggle)
  const ersUsing = (keys.ers || phys.ersActive) && pl.bt > 1;
  if (ersUsing && keys.up) {
    pl.bt = clamp(pl.bt - dt * 11.5, 0, 100);
  } else if (!ersUsing) {
    // Harvest ERS under braking or normal coasting
    const recharge = keys.down ? 7.5 : 2.2;
    pl.bt = clamp(pl.bt + dt * recharge, 0, 100);
  }
  if (pl.bt <= 0.5) phys.ersActive = false;

  // Tire Grip Calculation
  let grip = comp.grip * aeroFactor * wingGripPenalty;

  // Wear > 70% progressive grip drop (causes understeer/oversteer)
  if (pl.w > 70) {
    const excess = (pl.w - 70) / 30;
    grip *= 1 - excess * excess * 0.42;
  } else {
    grip *= 1 - (pl.w / 100) * 0.08;
  }

  // Tire temperature curve: cold tires (<75°C) or overheated (>112°C) lose grip
  if (pl.tireTemp < 75) {
    grip *= 0.84 + ((pl.tireTemp - 50) / 25) * 0.16;
  } else if (pl.tireTemp > 112) {
    grip *= Math.max(0.75, 1 - (pl.tireTemp - 112) * 0.012);
  }

  // Rain & Wet Track penalty for slicks
  if (wetHere && !pl.wet) {
    grip *= 0.52 + (pl.d.a.chuva / 100) * 0.12;
  } else if (!wetHere && pl.wet) {
    grip *= 0.84;
  }

  // Surface modifier
  if (phys.onCurb) {
    grip *= 0.86 + (suspFactor - 0.88) * 0.5;
  } else if (phys.surface === 'grass') {
    grip *= 0.48;
  } else if (phys.surface === 'gravel') {
    grip *= 0.36;
  }

  // Speed-sensitive steering
  const speedRatio = clamp(phys.speed / BASE_TOP_SPEED, 0, 1.2);
  const steerInput = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
  const maxSteerNow = MAX_STEER_ANGLE * (1 - speedRatio * 0.48);
  const targetSteer = steerInput * maxSteerNow;
  const steerResponse = 9.5;
  phys.steerAngle += (targetSteer - phys.steerAngle) * clamp(steerResponse * dt, 0, 1);

  // Compute forward & lateral velocity components
  const fx = Math.cos(phys.angle);
  const fy = Math.sin(phys.angle);
  const rx = -fy;
  const ry = fx;

  let forwardVel = phys.vx * fx + phys.vy * fy;
  let lateralVel = phys.vx * rx + phys.vy * ry;

  // Top speed cap
  let maxSpeed = BASE_TOP_SPEED * motorFactor * fuelWeightPenalty * wingDragPenalty;
  if (ersUsing) maxSpeed *= 1.075;
  if (phys.drsActive) maxSpeed *= 1.065;
  if (phys.slipstream > 0) maxSpeed *= 1 + phys.slipstream * 0.045;
  if (S.scMode === 'vsc') maxSpeed *= 0.7;
  else if (S.scMode === 'sc') maxSpeed *= 0.55;
  else if (S.flag > 0) maxSpeed *= 0.82;
  if (S.engineOverheatLaps > 0) maxSpeed *= 0.94;
  if (phys.surface === 'grass') maxSpeed *= 0.58;
  else if (phys.surface === 'gravel') maxSpeed *= 0.44;
  if (wetHere && !pl.wet) maxSpeed *= 0.84;

  // Throttle & Braking
  const accelBase = 305 * motorFactor * (ersUsing ? 1.18 : 1) * (phys.drsActive ? 1.06 : 1);
  const brakeBase = (wetHere && !pl.wet ? 340 : 540) * clamp(grip, 0.55, 1.2);

  phys.braking = false;
  phys.lockingUp = false;

  if (keys.up) {
    const highSpeedCurve = clamp(1.15 - (forwardVel / maxSpeed) * 0.65, 0.25, 1.15);
    forwardVel += accelBase * highSpeedCurve * dt;
  }
  if (keys.down) {
    if (forwardVel > 18) {
      phys.braking = true;
      forwardVel -= brakeBase * dt;
      // Lockup detection when braking hard on worn/cold/wet tires
      if (forwardVel > 190 && (grip < 0.86 || pl.brakeTemp > 720)) {
        phys.lockingUp = true;
        pl.w = Math.min(100, pl.w + dt * 1.4);
      }
    } else {
      // Reverse
      forwardVel = Math.max(-95, forwardVel - 160 * dt);
    }
  }

  // Rolling resistance & aero drag
  const drag = phys.offTrack ? 1.65 : 0.34;
  forwardVel -= forwardVel * drag * dt;
  if (forwardVel > maxSpeed) {
    forwardVel -= (forwardVel - maxSpeed) * clamp(4.5 * dt, 0, 1);
  }

  // Turning / Yaw physics
  if (Math.abs(forwardVel) > 4) {
    const dirSign = forwardVel >= 0 ? 1 : -1;
    const turnRate = (phys.steerAngle * Math.min(Math.abs(forwardVel), 360)) / 56;
    // High tire wear causes understeer/oversteer instability
    const wearInstability = pl.w > 70 ? ((pl.w - 70) / 30) * 0.28 : 0;
    const effectiveTurn = turnRate * clamp(grip, 0.48, 1.25) * (1 - wearInstability * 0.4);
    phys.angle = normalizeAngle(phys.angle + effectiveTurn * dirSign * dt);
  }

  // Lateral grip damping (tire slip angle -> drift/oversteer when grip is low!)
  const lateralFriction = clamp(grip * 7.8, 2.2, 11.5);
  lateralVel *= Math.exp(-lateralFriction * dt);

  // Reconstruct world velocity
  const nfx = Math.cos(phys.angle);
  const nfy = Math.sin(phys.angle);
  const nrx = -nfy;
  const nry = nfx;

  phys.vx = nfx * forwardVel + nrx * lateralVel;
  phys.vy = nfy * forwardVel + nry * lateralVel;
  phys.speed = Math.hypot(phys.vx, phys.vy);

  // Integrate position
  const prevX = phys.x;
  const prevY = phys.y;
  phys.x += phys.vx * dt;
  phys.y += phys.vy * dt;

  // Keep car within soft safety barrier (trackWidth * 2.2 from centerline)
  const newProj = worldToSpline(S.track, phys.x, phys.y, phys.lastSplineIdx);
  const barrierDist = halfW + 78;
  if (Math.abs(newProj.lateralOffset) > barrierDist) {
    const sign = Math.sign(newProj.lateralOffset);
    phys.x = newProj.point.x + newProj.point.nx * sign * barrierDist;
    phys.y = newProj.point.y + newProj.point.ny * sign * barrierDist;
    phys.vx *= 0.55;
    phys.vy *= 0.55;
    phys.speed *= 0.55;
  }

  // Update player spline progress S.pl.p smoothly
  const du = deltaU(pl.p, newProj.u);
  // Only count forward/backward motion smoothly
  if (Math.abs(du) < 0.15) {
    pl.p += du;
    pl.lap = Math.floor(pl.p);
  }
  pl.wx = phys.x;
  pl.wy = phys.y;
  pl.wAngle = phys.angle;
  pl.wSteer = phys.steerAngle;
  pl.wSpeed = phys.speed;
  pl.lateralLane = clamp(newProj.lateralOffset / (halfW * 0.9), -1.4, 1.4);

  // Gear & RPM telemetry
  const normSpd = clamp(Math.abs(forwardVel) / 480, 0, 1);
  phys.gear = forwardVel < -2 ? 0 : Math.max(1, Math.min(8, Math.ceil(normSpd * 8)));
  const gearMin = (phys.gear - 1) / 8;
  const gearMax = phys.gear / 8;
  phys.rpm = clamp(0.35 + ((normSpd - gearMin) / Math.max(0.05, gearMax - gearMin)) * 0.65, 0.25, 1);

  // Tire & Brake Temperatures + Wear in Driving Mode
  const lateralLoad = Math.abs(lateralVel) / 140;
  const targetTireTemp =
    (wetHere ? 76 : comp.optTemp) +
    lateralLoad * 18 +
    (phys.lockingUp ? 22 : 0) +
    (phys.offTrack ? 10 : 0) -
    (phys.speed < 120 ? 14 : 0);
  pl.tireTemp += (targetTireTemp - pl.tireTemp) * dt * 0.28;

  const targetBrakeTemp = phys.braking ? 740 : 280;
  pl.brakeTemp += (targetBrakeTemp - pl.brakeTemp) * dt * (phys.braking ? 1.4 : 0.45);

  const wearRate =
    0.18 *
    comp.wr *
    S.ab *
    (1.2 - team.su / 250) *
    (1 + lateralLoad * 0.9 + (phys.offTrack ? 1.8 : 0) + (pl.tireTemp > 112 ? 0.6 : 0)) *
    (30 / S.laps);
  pl.w = clamp(pl.w + wearRate * dt, 0, 100);

  // Fuel consumption
  pl.fuel = clamp(pl.fuel - (100 / (S.laps * 16)) * dt, 0, 100);

  // Engine temp
  const engineTarget = 98 + (ersUsing ? 12 : 0) + (S.engineOverheatLaps > 0 ? 14 : 0);
  pl.engineTemp += (engineTarget - pl.engineTemp) * dt * 0.25;

  // Skid marks when locking up or sliding sideways
  if ((phys.lockingUp || Math.abs(lateralVel) > 58) && !phys.offTrack) {
    const rearX = phys.x - nfx * 8.5;
    const rearY = phys.y - nfy * 8.5;
    const prevRearX = prevX - nfx * 8.5;
    const prevRearY = prevY - nfy * 8.5;
    for (const side of [-4.4, 4.4]) {
      S.skidMarks.push({
        x1: prevRearX + nrx * side,
        y1: prevRearY + nry * side,
        x2: rearX + nrx * side,
        y2: rearY + nry * side,
        alpha: phys.lockingUp ? 0.52 : 0.32,
        color: '#0e1014',
        width: 2.2,
      });
    }
    if (S.skidMarks.length > 420) S.skidMarks.splice(0, S.skidMarks.length - 420);
  }

  // Particles: lockup smoke, gravel/grass kickup, or rain spray
  if (phys.lockingUp || Math.abs(lateralVel) > 75) {
    S.particles.push({
      x: phys.x - nfx * 9 + rnd(-3, 3),
      y: phys.y - nfy * 9 + rnd(-3, 3),
      vx: -phys.vx * 0.15 + rnd(-18, 18),
      vy: -phys.vy * 0.15 + rnd(-18, 18),
      life: 0.45,
      maxLife: 0.45,
      size: rnd(3, 6),
      color: 'rgba(220, 226, 234, 0.55)',
    });
  } else if (phys.offTrack && phys.speed > 55) {
    S.particles.push({
      x: phys.x - nfx * 9 + rnd(-4, 4),
      y: phys.y - nfy * 9 + rnd(-4, 4),
      vx: -phys.vx * 0.2 + rnd(-22, 22),
      vy: -phys.vy * 0.2 + rnd(-22, 22),
      life: 0.4,
      maxLife: 0.4,
      size: rnd(2.5, 4.5),
      color: phys.surface === 'gravel' ? 'rgba(180, 162, 130, 0.7)' : 'rgba(72, 130, 62, 0.7)',
    });
  }

  // Corner-cutting detection: off-track on inside of a sharp corner at high speed
  if (
    phys.offTrack &&
    Math.abs(newProj.point.curvature) > 0.0055 &&
    Math.sign(newProj.lateralOffset) === Math.sign(newProj.point.curvature) &&
    phys.speed > 170
  ) {
    if (S.tick - S.lastEv > 40) {
      S.lastEv = S.tick;
      onPenaltyWarning('cut');
    }
  }

  // Soft car-to-car collision with nearby bots
  for (const bot of S.cars) {
    if (bot === pl || bot.dnf || bot.pit > 0) continue;
    const dx = phys.x - bot.wx;
    const dy = phys.y - bot.wy;
    const dist = Math.hypot(dx, dy);
    if (dist < 14 && dist > 0.01) {
      const push = (14 - dist) * 0.65;
      const nx = dx / dist;
      const ny = dy / dist;
      phys.x += nx * push;
      phys.y += ny * push;
      phys.vx += nx * 45;
      phys.vy += ny * 45;
      // Sparks on contact
      for (let k = 0; k < 5; k++) {
        S.particles.push({
          x: (phys.x + bot.wx) * 0.5,
          y: (phys.y + bot.wy) * 0.5,
          vx: rnd(-80, 80),
          vy: rnd(-80, 80),
          life: 0.3,
          maxLife: 0.3,
          size: 2.2,
          color: '#fbbf24',
        });
      }
      if (S.tick - S.lastEv > 50) {
        S.lastEv = S.tick;
        onPenaltyWarning('collision');
      }
    }
  }

  // Auto-enter pit lane if requested and crossing pit entry window (u in [0.91..0.97])
  const uNow = wrapU(pl.p);
  if (S.pitRequested && uNow >= 0.9 && uNow <= 0.98) {
    onPitTrigger();
  }
}
