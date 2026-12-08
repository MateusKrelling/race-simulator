import { VISOR_STYLES } from '../data/constants';
import type { HelmetConfig, PilotAppearance, TeamLivery } from '../state/types';

export function getVisorSpec(visor: HelmetConfig['visor']) {
  return VISOR_STYLES.find((v) => v.id === visor) || VISOR_STYLES[0];
}

/**
 * Minimalist SVG Driver Portrait (skin tone, hair/beard, team-colored race suit).
 */
export function renderPilotAvatarSvg(
  appearance: PilotAppearance,
  livery: TeamLivery,
  num: number,
  size = 92,
): string {
  const { skinTone, hairColor, hairStyle } = appearance;
  const hasBeard = hairStyle === 'beard_short' || hairStyle === 'beard_full';
  const isFullBeard = hairStyle === 'beard_full';

  let hairPath = '';
  switch (hairStyle) {
    case 'short':
    case 'beard_short':
      hairPath = `<path d="M29 36 C29 19, 71 19, 71 36 C68 29, 60 26, 50 26 C40 26, 33 29, 29 36 Z" fill="${hairColor}" />`;
      break;
    case 'fade':
    case 'beard_full':
      hairPath = `<path d="M32 33 C32 18, 68 18, 68 33 C65 26, 58 23, 50 23 C42 23, 35 26, 32 33 Z" fill="${hairColor}" />
        <rect x="33" y="21" width="34" height="8" rx="4" fill="${hairColor}" />`;
      break;
    case 'curly':
      hairPath = `<g fill="${hairColor}">
        <circle cx="35" cy="27" r="7"/><circle cx="44" cy="22" r="8"/><circle cx="55" cy="22" r="8"/><circle cx="64" cy="27" r="7"/>
        <circle cx="31" cy="34" r="5"/><circle cx="69" cy="34" r="5"/>
      </g>`;
      break;
    case 'long':
      hairPath = `<path d="M27 56 L27 34 C27 16, 73 16, 73 34 L73 56 L66 56 L66 36 C64 28, 36 28, 34 36 L34 56 Z" fill="${hairColor}" />`;
      break;
    case 'buzz':
      hairPath = `<path d="M31 35 C31 20, 69 20, 69 35 C66 29, 59 27, 50 27 C41 27, 34 29, 31 35 Z" fill="${hairColor}" opacity="0.78" />`;
      break;
  }

  const beardSvg = hasBeard
    ? isFullBeard
      ? `<path d="M33 48 C34 62, 66 62, 67 48 C65 55, 58 58, 50 58 C42 58, 35 55, 33 48 Z" fill="${hairColor}" opacity="0.9"/>
         <path d="M43 52 Q50 50 57 52 Q50 56 43 52 Z" fill="${hairColor}" opacity="0.85"/>`
      : `<path d="M35 50 C37 60, 63 60, 65 50 C62 55, 56 57, 50 57 C44 57, 38 55, 35 50 Z" fill="${hairColor}" opacity="0.55"/>`
    : '';

  return `<svg width="${size}" height="${size}" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" style="border-radius:10px;background:linear-gradient(160deg,#181e29,#0f131a);border:1px solid rgba(255,255,255,.12)">
    <!-- Shoulders & Race Suit -->
    <path d="M12 100 C14 76, 28 69, 50 69 C72 69, 86 76, 88 100 Z" fill="${livery.primary}" />
    <path d="M24 73 L34 100 L42 100 L35 71 Z" fill="${livery.secondary}" />
    <path d="M76 73 L66 100 L58 100 L65 71 Z" fill="${livery.secondary}" />
    <!-- Collar & Zipper -->
    <rect x="42" y="65" width="16" height="9" rx="3" fill="${livery.secondary}" />
    <line x1="50" y1="73" x2="50" y2="100" stroke="rgba(255,255,255,0.45)" stroke-width="1.6" />
    <!-- Driver number badge on suit -->
    <text x="72" y="92" font-family="Barlow Semi Condensed, sans-serif" font-weight="800" font-size="11" fill="${livery.numberColor}" text-anchor="middle">#${num}</text>
    <!-- Neck -->
    <rect x="43" y="57" width="14" height="12" rx="4" fill="${skinTone}" />
    <!-- Ears -->
    <circle cx="31" cy="44" r="4" fill="${skinTone}" />
    <circle cx="69" cy="44" r="4" fill="${skinTone}" />
    <!-- Face -->
    <rect x="32" y="25" width="36" height="36" rx="16" fill="${skinTone}" />
    <!-- Eyes & Brows -->
    <circle cx="43" cy="42" r="2.2" fill="#181b20" />
    <circle cx="57" cy="42" r="2.2" fill="#181b20" />
    <path d="M39 38 Q43 36.5 47 38" stroke="${hairColor}" stroke-width="1.8" fill="none" stroke-linecap="round"/>
    <path d="M53 38 Q57 36.5 61 38" stroke="${hairColor}" stroke-width="1.8" fill="none" stroke-linecap="round"/>
    <!-- Smile -->
    <path d="M45 51 Q50 54 55 51" stroke="#5c3a2b" stroke-width="1.6" fill="none" stroke-linecap="round" opacity="0.7"/>
    ${beardSvg}
    ${hairPath}
  </svg>`;
}

/**
 * Helmet Front View SVG for Pilot Creator / Helmet Editor.
 */
export function renderHelmetFrontSvg(helmet: HelmetConfig, num: number, size = 104): string {
  const visor = getVisorSpec(helmet.visor);
  const gradId = `hg_${Math.random().toString(36).slice(2, 7)}`;

  let patternSvg = '';
  switch (helmet.pattern) {
    case 'classic':
      patternSvg = `<rect x="43" y="10" width="14" height="80" fill="${helmet.secondaryColor}" />
        <rect x="48" y="10" width="4" height="80" fill="#ffffff" opacity="0.35" />`;
      break;
    case 'wings':
      patternSvg = `<path d="M12 52 L34 32 L34 45 L18 58 Z" fill="${helmet.secondaryColor}" />
        <path d="M88 52 L66 32 L66 45 L82 58 Z" fill="${helmet.secondaryColor}" />
        <path d="M22 25 L50 18 L78 25 L70 30 L50 24 L30 30 Z" fill="${helmet.secondaryColor}" opacity="0.85" />`;
      break;
    case 'geometric':
      patternSvg = `<polygon points="50,10 86,38 72,48 50,28 28,48 14,38" fill="${helmet.secondaryColor}" />
        <polygon points="15,66 38,60 44,86 22,84" fill="${helmet.secondaryColor}" opacity="0.85" />
        <polygon points="85,66 62,60 56,86 78,84" fill="${helmet.secondaryColor}" opacity="0.85" />`;
      break;
    case 'gradient':
      patternSvg = `<rect x="10" y="10" width="80" height="80" fill="url(#${gradId})" />`;
      break;
    case 'minimal':
      patternSvg = `<path d="M12 68 Q50 76 88 68 L88 74 Q50 82 12 74 Z" fill="${helmet.secondaryColor}" />`;
      break;
  }

  return `<svg width="${size}" height="${size}" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <clipPath id="${gradId}_clip">
        <path d="M16 56 C16 24, 30 12, 50 12 C70 12, 84 24, 84 56 C84 76, 72 88, 50 88 C28 88, 16 76, 16 56 Z" />
      </clipPath>
      <linearGradient id="${gradId}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="${helmet.baseColor}" />
        <stop offset="100%" stop-color="${helmet.secondaryColor}" />
      </linearGradient>
    </defs>
    <!-- Shell Base -->
    <g clip-path="url(#${gradId}_clip)">
      <rect x="10" y="10" width="80" height="80" fill="${helmet.baseColor}" />
      ${patternSvg}
      <!-- Top glossy reflection -->
      <ellipse cx="50" cy="22" rx="22" ry="7" fill="#ffffff" opacity="0.22" />
    </g>
    <!-- Shell Outline -->
    <path d="M16 56 C16 24, 30 12, 50 12 C70 12, 84 24, 84 56 C84 76, 72 88, 50 88 C28 88, 16 76, 16 56 Z"
      fill="none" stroke="rgba(0,0,0,0.55)" stroke-width="2" />
    <!-- Visor Strip -->
    <path d="M20 44 Q50 38 80 44 L78 58 Q50 64 22 58 Z" fill="${visor.fill}" stroke="#0b0d12" stroke-width="2" />
    <path d="M25 46 Q50 41 75 46 L73 50 Q50 46 27 50 Z" fill="${visor.highlight}" opacity="0.5" />
    <!-- Chin Vent -->
    <rect x="43" y="74" width="14" height="5" rx="2" fill="#14171f" />
    <!-- Number on forehead -->
    <text x="50" y="34" font-family="Barlow Semi Condensed, sans-serif" font-weight="800" font-size="13" fill="#ffffff" stroke="#000000" stroke-width="0.6" text-anchor="middle">${num}</text>
  </svg>`;
}

/**
 * Helmet Top-Down View SVG (matches how the helmet appears inside the F1 cockpit).
 */
export function renderHelmetTopSvg(helmet: HelmetConfig, num: number, size = 104): string {
  const visor = getVisorSpec(helmet.visor);
  const id = `ht_${Math.random().toString(36).slice(2, 7)}`;

  let patternSvg = '';
  switch (helmet.pattern) {
    case 'classic':
      patternSvg = `<rect x="43" y="12" width="14" height="76" fill="${helmet.secondaryColor}" />`;
      break;
    case 'wings':
      patternSvg = `<path d="M16 44 L36 30 L34 68 L18 58 Z" fill="${helmet.secondaryColor}" />
        <path d="M84 44 L64 30 L66 68 L82 58 Z" fill="${helmet.secondaryColor}" />`;
      break;
    case 'geometric':
      patternSvg = `<polygon points="50,18 82,48 50,82 18,48" fill="${helmet.secondaryColor}" opacity="0.9" />`;
      break;
    case 'gradient':
      patternSvg = `<rect x="12" y="12" width="76" height="76" fill="url(#${id}_g)" />`;
      break;
    case 'minimal':
      patternSvg = `<circle cx="50" cy="50" r="24" fill="none" stroke="${helmet.secondaryColor}" stroke-width="5" />`;
      break;
  }

  return `<svg width="${size}" height="${size}" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <clipPath id="${id}_c">
        <ellipse cx="50" cy="50" rx="32" ry="36" />
      </clipPath>
      <linearGradient id="${id}_g" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="${helmet.secondaryColor}" />
        <stop offset="100%" stop-color="${helmet.baseColor}" />
      </linearGradient>
    </defs>
    <g clip-path="url(#${id}_c)">
      <rect x="12" y="12" width="76" height="76" fill="${helmet.baseColor}" />
      ${patternSvg}
      <!-- Top Visor Rim (Front is UP) -->
      <path d="M22 26 Q50 12 78 26 L75 34 Q50 22 25 34 Z" fill="${visor.fill}" />
      <path d="M28 24 Q50 15 72 24" stroke="${visor.highlight}" stroke-width="2" fill="none" opacity="0.6" />
    </g>
    <ellipse cx="50" cy="50" rx="32" ry="36" fill="none" stroke="rgba(0,0,0,0.6)" stroke-width="2" />
    <text x="50" y="61" font-family="Barlow Semi Condensed, sans-serif" font-weight="800" font-size="18" fill="#ffffff" stroke="#000000" stroke-width="0.8" text-anchor="middle">${num}</text>
  </svg>`;
}

/**
 * Draws the custom helmet directly on Canvas 2D inside the F1 cockpit (facing +X).
 */
export function drawHelmetTopCanvas(
  ctx: CanvasRenderingContext2D,
  helmet: HelmetConfig,
  cx: number,
  cy: number,
  radius: number,
): void {
  const visor = getVisorSpec(helmet.visor);
  ctx.save();
  ctx.translate(cx, cy);

  ctx.beginPath();
  ctx.ellipse(0, 0, radius * 1.12, radius, 0, 0, Math.PI * 2);
  ctx.save();
  ctx.clip();

  // Base shell
  ctx.fillStyle = helmet.baseColor;
  ctx.fillRect(-radius * 1.2, -radius * 1.2, radius * 2.4, radius * 2.4);

  // Pattern (car faces +X, so forward is +X)
  ctx.fillStyle = helmet.secondaryColor;
  switch (helmet.pattern) {
    case 'classic':
      ctx.fillRect(-radius * 1.2, -radius * 0.28, radius * 2.4, radius * 0.56);
      break;
    case 'wings':
      ctx.beginPath();
      ctx.moveTo(-radius * 0.6, -radius);
      ctx.lineTo(radius * 0.4, -radius * 0.35);
      ctx.lineTo(-radius * 0.9, -radius * 0.35);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-radius * 0.6, radius);
      ctx.lineTo(radius * 0.4, radius * 0.35);
      ctx.lineTo(-radius * 0.9, radius * 0.35);
      ctx.closePath();
      ctx.fill();
      break;
    case 'geometric':
      ctx.beginPath();
      ctx.moveTo(radius * 0.85, 0);
      ctx.lineTo(0, -radius * 0.85);
      ctx.lineTo(-radius * 0.85, 0);
      ctx.lineTo(0, radius * 0.85);
      ctx.closePath();
      ctx.fill();
      break;
    case 'gradient': {
      const grad = ctx.createLinearGradient(-radius, 0, radius, 0);
      grad.addColorStop(0, helmet.baseColor);
      grad.addColorStop(1, helmet.secondaryColor);
      ctx.fillStyle = grad;
      ctx.fillRect(-radius * 1.2, -radius * 1.2, radius * 2.4, radius * 2.4);
      break;
    }
    case 'minimal':
      ctx.strokeStyle = helmet.secondaryColor;
      ctx.lineWidth = radius * 0.25;
      ctx.beginPath();
      ctx.arc(0, 0, radius * 0.65, 0, Math.PI * 2);
      ctx.stroke();
      break;
  }

  // Visor on front (+X)
  ctx.fillStyle = visor.fill;
  ctx.beginPath();
  ctx.arc(radius * 0.42, 0, radius * 0.72, -0.75, 0.75);
  ctx.fill();

  ctx.restore();

  // Outline
  ctx.strokeStyle = 'rgba(0,0,0,0.75)';
  ctx.lineWidth = 0.5;
  ctx.beginPath();
  ctx.ellipse(0, 0, radius * 1.12, radius, 0, 0, Math.PI * 2);
  ctx.stroke();

  ctx.restore();
}
