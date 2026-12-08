import {
  HAIR_COLORS,
  HAIR_STYLES,
  HELMET_PATTERNS,
  HELMET_SWATCHES,
  SKIN_TONES,
  VISOR_STYLES,
} from '../data/constants';
import {
  renderHelmetFrontSvg,
  renderHelmetTopSvg,
  renderPilotAvatarSvg,
} from '../render/helmetRenderer';
import type {
  HairStyle,
  HelmetPattern,
  PilotAppearance,
  TeamLivery,
  VisorStyle,
} from '../state/types';

export function defaultAppearance(): PilotAppearance {
  return {
    skinTone: SKIN_TONES[1].color,
    hairColor: HAIR_COLORS[0].color,
    hairStyle: 'fade',
    helmet: {
      baseColor: '#e10600',
      secondaryColor: '#ffd100',
      pattern: 'wings',
      visor: 'blue',
    },
  };
}

/**
 * Mounts an interactive Pilot Avatar & Helmet Customizer inside `container`.
 * Mutates `appearance` live and calls `onChange` whenever any property updates.
 */
export function mountPilotCustomizer(
  container: HTMLElement,
  appearance: PilotAppearance,
  livery: TeamLivery,
  getNumber: () => number,
  onChange?: () => void,
): void {
  const render = () => {
    const num = Math.max(1, Math.min(99, getNumber() || 1));
    container.innerHTML = `
      <div class="helmet-preview-row">
        <div class="preview-box">
          ${renderPilotAvatarSvg(appearance, livery, num, 96)}
          <span>Piloto (Macacão da Equipe)</span>
        </div>
        <div class="preview-box">
          ${renderHelmetFrontSvg(appearance.helmet, num, 96)}
          <span>Capacete (Frente)</span>
        </div>
        <div class="preview-box">
          ${renderHelmetTopSvg(appearance.helmet, num, 96)}
          <span>Capacete (Topo / Cockpit)</span>
        </div>
      </div>

      <div class="g2">
        <div>
          <label class="mu"><b>Tom de pele</b></label>
          <div class="swatch-row">
            ${SKIN_TONES.map(
              (s) =>
                `<button type="button" class="swatch ${appearance.skinTone === s.color ? 'on' : ''}" data-skin="${s.color}" title="${s.label}" style="background:${s.color}"></button>`,
            ).join('')}
          </div>

          <label class="mu"><b>Cor do cabelo / barba</b></label>
          <div class="swatch-row">
            ${HAIR_COLORS.map(
              (h) =>
                `<button type="button" class="swatch ${appearance.hairColor === h.color ? 'on' : ''}" data-hair-color="${h.color}" title="${h.label}" style="background:${h.color}"></button>`,
            ).join('')}
          </div>

          <label class="mu"><b>Estilo de cabelo / barba</b></label><br />
          <select id="ed-hair-style" style="width:100%">
            ${HAIR_STYLES.map(
              (st) =>
                `<option value="${st.id}" ${appearance.hairStyle === st.id ? 'selected' : ''}>${st.label}</option>`,
            ).join('')}
          </select>
        </div>

        <div>
          <label class="mu"><b>Cor base do capacete</b></label>
          <div class="swatch-row">
            ${HELMET_SWATCHES.map(
              (c) =>
                `<button type="button" class="swatch ${appearance.helmet.baseColor.toLowerCase() === c ? 'on' : ''}" data-hbase="${c}" style="background:${c}"></button>`,
            ).join('')}
            <input type="color" id="ed-hbase-pick" value="${appearance.helmet.baseColor}" title="Cor personalizada" />
          </div>

          <label class="mu"><b>Cor secundária / detalhe</b></label>
          <div class="swatch-row">
            ${HELMET_SWATCHES.map(
              (c) =>
                `<button type="button" class="swatch ${appearance.helmet.secondaryColor.toLowerCase() === c ? 'on' : ''}" data-hsec="${c}" style="background:${c}"></button>`,
            ).join('')}
            <input type="color" id="ed-hsec-pick" value="${appearance.helmet.secondaryColor}" title="Cor personalizada" />
          </div>

          <div class="g2" style="gap:6px">
            <div>
              <label class="mu"><b>Padrão</b></label><br />
              <select id="ed-hpat" style="width:100%">
                ${HELMET_PATTERNS.map(
                  (p) =>
                    `<option value="${p.id}" ${appearance.helmet.pattern === p.id ? 'selected' : ''}>${p.label}</option>`,
                ).join('')}
              </select>
            </div>
            <div>
              <label class="mu"><b>Viseira</b></label><br />
              <select id="ed-hvis" style="width:100%">
                ${VISOR_STYLES.map(
                  (v) =>
                    `<option value="${v.id}" ${appearance.helmet.visor === v.id ? 'selected' : ''}>${v.label}</option>`,
                ).join('')}
              </select>
            </div>
          </div>
        </div>
      </div>
    `;

    // Bind events
    container.querySelectorAll<HTMLButtonElement>('[data-skin]').forEach((b) =>
      b.addEventListener('click', () => {
        appearance.skinTone = b.dataset.skin!;
        render();
        onChange?.();
      }),
    );
    container.querySelectorAll<HTMLButtonElement>('[data-hair-color]').forEach((b) =>
      b.addEventListener('click', () => {
        appearance.hairColor = b.dataset.hairColor!;
        render();
        onChange?.();
      }),
    );
    container.querySelector<HTMLSelectElement>('#ed-hair-style')?.addEventListener('change', (e) => {
      appearance.hairStyle = (e.target as HTMLSelectElement).value as HairStyle;
      render();
      onChange?.();
    });

    container.querySelectorAll<HTMLButtonElement>('[data-hbase]').forEach((b) =>
      b.addEventListener('click', () => {
        appearance.helmet.baseColor = b.dataset.hbase!;
        render();
        onChange?.();
      }),
    );
    container.querySelector<HTMLInputElement>('#ed-hbase-pick')?.addEventListener('input', (e) => {
      appearance.helmet.baseColor = (e.target as HTMLInputElement).value;
      render();
      onChange?.();
    });

    container.querySelectorAll<HTMLButtonElement>('[data-hsec]').forEach((b) =>
      b.addEventListener('click', () => {
        appearance.helmet.secondaryColor = b.dataset.hsec!;
        render();
        onChange?.();
      }),
    );
    container.querySelector<HTMLInputElement>('#ed-hsec-pick')?.addEventListener('input', (e) => {
      appearance.helmet.secondaryColor = (e.target as HTMLInputElement).value;
      render();
      onChange?.();
    });

    container.querySelector<HTMLSelectElement>('#ed-hpat')?.addEventListener('change', (e) => {
      appearance.helmet.pattern = (e.target as HTMLSelectElement).value as HelmetPattern;
      render();
      onChange?.();
    });
    container.querySelector<HTMLSelectElement>('#ed-hvis')?.addEventListener('change', (e) => {
      appearance.helmet.visor = (e.target as HTMLSelectElement).value as VisorStyle;
      render();
      onChange?.();
    });
  };

  render();
}
