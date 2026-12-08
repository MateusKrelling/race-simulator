import { CT, STY } from '../data/constants';
import { createCareer } from '../sim/career';
import { store } from '../state/store';
import type { DriverStyle, TeamLivery } from '../state/types';
import { defaultAppearance, mountPilotCustomizer } from './helmetEditor';
import { showHubScreen } from './hubScreen';
import { $, headerHtml, setAppHtml } from './shared';

const PREVIEW_LIVERY: TeamLivery = {
  primary: '#0b8a76',
  secondary: '#141922',
  numberColor: '#ffffff',
  haloColor: '#141922',
};

export function showCreateScreen(): void {
  store.G = null;
  let selectedStyle: DriverStyle | '' = '';
  const appearance = defaultAppearance();

  setAppHtml(
    headerHtml() +
      `<div class="card">
        <h2>Crie seu piloto</h2>
        <p class="mu">Você começa na Apex Acesso (F2), aos 19 anos, em uma equipe do fundo do grid. Personalize sua identidade e seu capacete — ele aparecerá no cockpit em tempo real!</p>
        <div style="margin-bottom:8px">
          <input id="fn" placeholder="Nome" maxlength="14" />
          <input id="ln" placeholder="Sobrenome" maxlength="16" />
          <input id="nm" type="number" min="1" max="99" value="27" placeholder="Número" style="width:96px" />
          <select id="ct">${CT.map((c) => `<option value="${c[0]}">${c[1]}</option>`).join('')}</select>
        </div>

        <h3>Aparência & Capacete</h3>
        <div id="pilot-customizer"></div>

        <h3 style="margin-top:12px">Tipo de pilotagem</h3>
        <div id="sty">
          ${(Object.entries(STY) as [DriverStyle, (typeof STY)[DriverStyle]][])
            .map(
              ([k, v]) =>
                `<button type="button" class="b" data-k="${k}"><b>${v.n}</b><br /><span class="mu">${v.d}</span></button>`,
            )
            .join('')}
        </div>

        <p style="margin-top:12px">
          <button type="button" class="b pri" id="start-career">Começar carreira</button>
          <span id="er" style="color:var(--wr);margin-left:8px"></span>
        </p>
      </div>`,
  );

  const customizerEl = $('#pilot-customizer');
  const getNum = () => Number(($('#nm') as HTMLInputElement | null)?.value || 27);
  if (customizerEl) {
    mountPilotCustomizer(customizerEl, appearance, PREVIEW_LIVERY, getNum);
  }

  $('#nm')?.addEventListener('input', () => {
    if (customizerEl) mountPilotCustomizer(customizerEl, appearance, PREVIEW_LIVERY, getNum);
  });

  document.querySelectorAll<HTMLButtonElement>('#sty .b').forEach((btn) => {
    btn.addEventListener('click', () => {
      selectedStyle = btn.dataset.k as DriverStyle;
      document.querySelectorAll<HTMLButtonElement>('#sty .b').forEach((b) => {
        b.classList.toggle('on', b.dataset.k === selectedStyle);
      });
    });
  });

  $('#start-career')?.addEventListener('click', () => {
    const f = ($('#fn') as HTMLInputElement).value.trim();
    const l = ($('#ln') as HTMLInputElement).value.trim();
    const n = Number(($('#nm') as HTMLInputElement).value);
    const cc = ($('#ct') as HTMLSelectElement).value;
    if (!f || !l || !(n >= 1 && n <= 99) || !selectedStyle) {
      const er = $('#er');
      if (er) er.textContent = 'Preencha nome, sobrenome, número de 1 a 99 e o tipo de pilotagem.';
      return;
    }
    createCareer(f, l, n, cc, selectedStyle, appearance);
    showHubScreen();
  });
}
