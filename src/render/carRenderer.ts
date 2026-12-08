import { COMP } from '../data/constants';
import type { CompoundKey, HelmetConfig, TeamLivery } from '../state/types';
import { drawHelmetTopCanvas } from './helmetRenderer';

export interface CarDrawOptions {
  x: number;
  y: number;
  angle: number;
  livery: TeamLivery;
  compound: CompoundKey;
  steerAngle: number;
  drsOpen: boolean;
  rainLightBlink: boolean;
  helmet: HelmetConfig;
  carNumber: number;
  wingDamage: number;
  isPlayer: boolean;
  scale?: number;
}

function drawWheel(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  steer: number,
  compoundColor: string,
): void {
  ctx.save();
  ctx.translate(x, y);
  if (steer !== 0) ctx.rotate(steer);

  // Tire rubber body
  ctx.fillStyle = '#141619';
  ctx.beginPath();
  ctx.roundRect(-w / 2, -h / 2, w, h, 1.3);
  ctx.fill();

  // Subtle tread highlight
  ctx.fillStyle = 'rgba(255,255,255,0.07)';
  ctx.fillRect(-w * 0.35, -h * 0.2, w * 0.7, h * 0.4);

  // Compound sidewall stripe
  ctx.fillStyle = compoundColor;
  ctx.fillRect(-w * 0.42, -h / 2 + 0.35, w * 0.84, 0.75);
  ctx.fillRect(-w * 0.42, h / 2 - 1.1, w * 0.84, 0.75);

  ctx.restore();
}

/**
 * Draws a realistic Top-Down modern Formula 1 car (~5.6m x 2.0m proportions).
 * Local space: car center is (0,0), nose points to +X, length ≈ 27u, width ≈ 10.2u.
 */
export function drawF1Car(ctx: CanvasRenderingContext2D, opts: CarDrawOptions): void {
  const {
    x,
    y,
    angle,
    livery,
    compound,
    steerAngle,
    drsOpen,
    rainLightBlink,
    helmet,
    carNumber,
    wingDamage,
    isPlayer,
    scale = 1,
  } = opts;

  const compColor = COMP[compound].color;

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  if (scale !== 1) ctx.scale(scale, scale);

  // Subtle player indicator halo for readability in pack battles
  if (isPlayer) {
    ctx.save();
    ctx.strokeStyle = 'rgba(56, 209, 180, 0.55)';
    ctx.lineWidth = 1.1;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.ellipse(0, 0, 17.5, 9.2, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Drop shadow
  ctx.save();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
  ctx.beginPath();
  ctx.ellipse(-0.5, 1.2, 13.5, 5.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 1. Carbon Fiber Floor / Underbody
  ctx.fillStyle = '#171a20';
  ctx.beginPath();
  ctx.moveTo(-10.5, -3.6);
  ctx.lineTo(4.2, -3.9);
  ctx.lineTo(6.2, -2.1);
  ctx.lineTo(6.2, 2.1);
  ctx.lineTo(4.2, 3.9);
  ctx.lineTo(-10.5, 3.6);
  ctx.closePath();
  ctx.fill();

  // 2. Front & Rear Suspension Wishbones (#2a2f3a)
  ctx.strokeStyle = '#2a2f3a';
  ctx.lineWidth = 0.85;
  ctx.beginPath();
  // Front wishbones
  ctx.moveTo(8.8, -1.0);
  ctx.lineTo(7.4, -4.4);
  ctx.moveTo(6.0, -1.2);
  ctx.lineTo(7.4, -4.4);
  ctx.moveTo(8.8, 1.0);
  ctx.lineTo(7.4, 4.4);
  ctx.moveTo(6.0, 1.2);
  ctx.lineTo(7.4, 4.4);
  // Rear wishbones
  ctx.moveTo(-7.8, -1.4);
  ctx.lineTo(-8.4, -4.5);
  ctx.moveTo(-9.8, -1.3);
  ctx.lineTo(-8.4, -4.5);
  ctx.moveTo(-7.8, 1.4);
  ctx.lineTo(-8.4, 4.5);
  ctx.moveTo(-9.8, 1.3);
  ctx.lineTo(-8.4, 4.5);
  ctx.stroke();

  // 3. Exposed Tires (4 wheels, front wheels steer visually!)
  drawWheel(ctx, 7.5, -4.6, 4.6, 2.35, steerAngle, compColor);
  drawWheel(ctx, 7.5, 4.6, 4.6, 2.35, steerAngle, compColor);
  drawWheel(ctx, -8.4, -4.75, 5.1, 2.75, 0, compColor);
  drawWheel(ctx, -8.4, 4.75, 5.1, 2.75, 0, compColor);

  // 4. Front Wing (with optional damage)
  ctx.save();
  // Mainplane carbon
  ctx.fillStyle = '#1a1d24';
  const leftWingY = wingDamage > 0 ? -3.4 : -5.1;
  ctx.beginPath();
  ctx.moveTo(11.3, leftWingY);
  ctx.lineTo(13.6, -1.2);
  ctx.lineTo(13.6, 1.2);
  ctx.lineTo(11.3, 5.1);
  ctx.lineTo(10.0, 4.9);
  ctx.lineTo(10.4, 1.0);
  ctx.lineTo(10.4, -1.0);
  ctx.lineTo(10.0, leftWingY + 0.2);
  ctx.closePath();
  ctx.fill();

  // Layered colored flaps
  ctx.fillStyle = livery.secondary;
  ctx.beginPath();
  ctx.moveTo(10.6, leftWingY + 0.4);
  ctx.lineTo(12.2, -1.1);
  ctx.lineTo(12.2, 1.1);
  ctx.lineTo(10.6, 4.7);
  ctx.lineTo(10.1, 4.6);
  ctx.lineTo(11.4, 1.0);
  ctx.lineTo(11.4, -1.0);
  ctx.lineTo(10.1, leftWingY + 0.5);
  ctx.closePath();
  ctx.fill();

  // Endplates
  ctx.fillStyle = livery.primary;
  if (wingDamage <= 0) {
    ctx.fillRect(9.9, -5.25, 2.0, 0.55);
  }
  ctx.fillRect(9.9, 4.7, 2.0, 0.55);
  ctx.restore();

  // 5. Sculpted Sidepods & Engine Cover (Primary Livery)
  ctx.fillStyle = livery.primary;
  ctx.beginPath();
  // Nose tip to sidepods to rear coke-bottle taper
  ctx.moveTo(13.3, 0);
  ctx.quadraticCurveTo(10.5, -1.2, 5.8, -1.4);
  ctx.lineTo(4.2, -3.55);
  ctx.quadraticCurveTo(-1.0, -3.7, -5.5, -2.55);
  ctx.lineTo(-10.8, -1.35);
  ctx.lineTo(-10.8, 1.35);
  ctx.lineTo(-5.5, 2.55);
  ctx.quadraticCurveTo(-1.0, 3.7, 4.2, 3.55);
  ctx.lineTo(5.8, 1.4);
  ctx.quadraticCurveTo(10.5, 1.2, 13.3, 0);
  ctx.closePath();
  ctx.fill();

  // Sidepod air intakes (dark recessed)
  ctx.fillStyle = '#0e1015';
  ctx.beginPath();
  ctx.ellipse(4.1, -2.55, 0.7, 0.95, 0.25, 0, Math.PI * 2);
  ctx.ellipse(4.1, 2.55, 0.7, 0.95, -0.25, 0, Math.PI * 2);
  ctx.fill();

  // Secondary Livery Accents (nose stripe + sidepod swoosh)
  ctx.fillStyle = livery.secondary;
  ctx.beginPath();
  ctx.moveTo(12.8, 0);
  ctx.lineTo(5.5, -0.55);
  ctx.lineTo(5.5, 0.55);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(3.4, -3.35);
  ctx.quadraticCurveTo(-1.5, -3.2, -6.4, -2.0);
  ctx.lineTo(-6.4, -1.3);
  ctx.quadraticCurveTo(-1.5, -2.4, 3.2, -2.6);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(3.4, 3.35);
  ctx.quadraticCurveTo(-1.5, 3.2, -6.4, 2.0);
  ctx.lineTo(-6.4, 1.3);
  ctx.quadraticCurveTo(-1.5, 2.4, 3.2, 2.6);
  ctx.closePath();
  ctx.fill();

  // 6. Cockpit Opening & Custom Driver Helmet
  ctx.fillStyle = '#0b0d12';
  ctx.beginPath();
  ctx.ellipse(0.6, 0, 3.1, 1.45, 0, 0, Math.PI * 2);
  ctx.fill();

  // Visible custom pilot helmet inside cockpit!
  drawHelmetTopCanvas(ctx, helmet, 0.1, 0, 1.38);

  // Halo Arch
  ctx.strokeStyle = livery.haloColor;
  ctx.lineWidth = 0.75;
  ctx.beginPath();
  ctx.moveTo(3.4, 0);
  ctx.lineTo(1.7, 0);
  ctx.moveTo(2.3, 0);
  ctx.quadraticCurveTo(0.8, -1.55, -1.2, -1.35);
  ctx.moveTo(2.3, 0);
  ctx.quadraticCurveTo(0.8, 1.55, -1.2, 1.35);
  ctx.stroke();

  // Airbox / Roll hoop behind cockpit
  ctx.fillStyle = '#11141a';
  ctx.beginPath();
  ctx.ellipse(-2.0, 0, 0.85, 0.65, 0, 0, Math.PI * 2);
  ctx.fill();

  // Dorsal Fin on engine cover
  ctx.strokeStyle = livery.secondary;
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.moveTo(-2.8, 0);
  ctx.lineTo(-9.6, 0);
  ctx.stroke();

  // Car Number on Nose
  ctx.save();
  ctx.translate(7.4, 0);
  ctx.rotate(Math.PI / 2);
  ctx.fillStyle = livery.numberColor;
  ctx.font = '800 2.5px "Barlow Semi Condensed", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(carNumber), 0, 0);
  ctx.restore();

  // 7. Rear Wing (with animated DRS flap opening!)
  // Rear wing endplates
  ctx.fillStyle = '#1a1d24';
  ctx.fillRect(-13.3, -4.1, 2.7, 0.65);
  ctx.fillRect(-13.3, 3.45, 2.7, 0.65);

  // Main rear wing element
  ctx.fillStyle = livery.primary;
  ctx.fillRect(-12.2, -3.6, 1.3, 7.2);

  // Upper DRS flap: opens visibly (shifts back with gap) when drsOpen is true
  ctx.fillStyle = drsOpen ? '#38d1b4' : livery.secondary;
  const drsShift = drsOpen ? -1.15 : -0.45;
  const drsThickness = drsOpen ? 0.55 : 1.05;
  ctx.fillRect(-12.2 + drsShift, -3.5, drsThickness, 7.0);

  // 8. Rear LED Light (blinks red in rain, ERS recharge, or Safety Car/VSC)
  if (rainLightBlink) {
    ctx.fillStyle = '#ff1e27';
    ctx.shadowColor = '#ff1e27';
    ctx.shadowBlur = 6;
    ctx.fillRect(-11.4, -0.55, 0.9, 1.1);
    ctx.shadowBlur = 0;
  } else {
    ctx.fillStyle = '#4a1215';
    ctx.fillRect(-11.4, -0.45, 0.7, 0.9);
  }

  ctx.restore();
}
