import { COMP, SETUPS } from '../data/constants';
import { pressQ } from '../data/events';
import { CAL } from '../data/tracks';
import {
  applyEventEffects,
  renderRaceInfoHtml,
  runPress,
  runQualifying,
  runSetup,
  runTeamMeeting,
} from '../sim/weekend';
import { store } from '../state/store';
import type { CompoundKey } from '../state/types';
import { rowHtml } from '../utils/format';
import { startRaceScreen } from './raceScreen';
import {
  $,
  bindStandingsButtons,
  headerHtml,
  setAppHtml,
  showFeedback,
  standingsHtml,
} from './shared';

export function showWeekendScreen(): void {
  const G = store.G;
  const W = store.W;
  if (!G || !W) return;
  G.rr = showWeekendScreen;

  const gp = CAL[G.cat][G.race];
  const s = W.st;
  const head = headerHtml() + `<h2>GP ${gp[0]}</h2>`;

  // 1. Pre-weekend random/contextual event
  if (s === 0 && W.ev && !W.evd) {
    setAppHtml(
      head +
        `<div class="card">
          <h3>${W.ev[0]}</h3>
          <p>${W.ev[1]}</p>
          ${W.ev[2].map((o, i) => `<button class="b" data-evp="${i}">${o[0]}</button>`).join('')}
        </div>` +
        standingsHtml(),
    );
    document.querySelectorAll<HTMLButtonElement>('[data-evp]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.evp);
        const r = W.ev![2][idx][1]();
        W.evd = true;
        showFeedback(W.ev![0], r[0], r[1], applyEventEffects(G, W, r[2]), () => showWeekendScreen());
      });
    });
    bindStandingsButtons();
    return;
  }

  // 2. Friday Free Practice Setup
  if (s === 0) {
    setAppHtml(
      head +
        `<div class="card">
          <h3>Sexta, treino livre</h3>
          <p class="mu">Previsão: ${W.rain ? 'chuva provável no domingo' : 'tempo seco'}. Escolha o acerto do carro.</p>
          ${SETUPS.map(
            (x, i) =>
              `<button class="b" data-setup="${i}"><b>${x[0]}</b><br /><span class="mu">${x[1]}</span></button>`,
          ).join('')}
        </div>` +
        standingsHtml(),
    );
    document.querySelectorAll<HTMLButtonElement>('[data-setup]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const res = runSetup(G, W, Number(btn.dataset.setup));
        showFeedback('Treino livre', res.ok, res.text, res.fx, () => showWeekendScreen());
      });
    });
    bindStandingsButtons();
    return;
  }

  // 3. Friday Press Conference
  if (s === 1) {
    W.q = W.q || pressQ(G);
    setAppHtml(
      head +
        `<div class="card">
          <h3>Sexta, coletiva de imprensa</h3>
          <p>${W.q[0]}</p>
          ${W.q[1].map((o, i) => `<button class="b" data-pr="${i}">${o[0]}</button>`).join('')}
        </div>` +
        standingsHtml(),
    );
    document.querySelectorAll<HTMLButtonElement>('[data-pr]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const res = runPress(G, W, Number(btn.dataset.pr));
        showFeedback('Coletiva de imprensa', res.ok, res.text, res.fx, () => showWeekendScreen());
      });
    });
    bindStandingsButtons();
    return;
  }

  // 4. Friday Team Meeting
  if (s === 2) {
    setAppHtml(
      head +
        `<div class="card">
          <h3>Sexta, reunião com a equipe</h3>
          <p class="mu">Confiança da equipe: ${G.trust}/10</p>
          <button class="b" data-tm="0"><b>Pedir peças novas</b><br /><span class="mu">Pode melhorar o carro. Depende da confiança.</span></button>
          <button class="b" data-tm="1"><b>Focar na estratégia de pit</b><br /><span class="mu">Paradas mais rápidas (-20%).</span></button>
          <button class="b" data-tm="2"><b>Conversar com o companheiro</b><br /><span class="mu">Ambiente melhor e mais confiança.</span></button>
        </div>` +
        standingsHtml(),
    );
    document.querySelectorAll<HTMLButtonElement>('[data-tm]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const res = runTeamMeeting(G, W, Number(btn.dataset.tm));
        showFeedback('Reunião com a equipe', res.ok, res.text, res.fx, () => showWeekendScreen());
      });
    });
    bindStandingsButtons();
    return;
  }

  // 5. Saturday Qualifying
  if (s === 3) {
    setAppHtml(
      head +
        `<div class="card">
          <h3>Sábado, classificação</h3>
          <p>Como será a sua volta rápida?</p>
          <button class="b" data-q="0"><b>Volta segura</b><br /><span class="mu">Pouca variação no resultado.</span></button>
          <button class="b" data-q="1"><b>Volta no limite</b><br /><span class="mu">Pode render a pole ou um erro.</span></button>
        </div>` +
        standingsHtml(),
    );
    document.querySelectorAll<HTMLButtonElement>('[data-q]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const res = runQualifying(G, W, btn.dataset.q === '1');
        showFeedback('Classificação', res.ok, res.text, [], () => showWeekendScreen());
      });
    });
    bindStandingsButtons();
    return;
  }

  // 6. Starting Grid & Tire Choice
  const pp = W.grid.indexOf(G.P) + 1;
  setAppHtml(
    head +
      `<div class="card">
        <h3>Sábado, grid de largada</h3>
        <p>Você larga em <b>P${pp}</b>.</p>
        <table>
          ${W.grid.slice(0, 5).map((d, i) => rowHtml(i + 1, d, '', G.T)).join('')}
          ${pp > 5 ? rowHtml(pp, G.P, '', G.T) : ''}
        </table>
        ${renderRaceInfoHtml(G, W)}
        <p><b>Escolha o pneu de largada:</b></p>
        ${(['s', 'm', 'h'] as CompoundKey[])
          .map(
            (k) =>
              `<button class="b" data-start-cp="${k}"><span class="comp-dot" style="background:${COMP[k].color}"></span><b>${COMP[k].n}</b><br /><span class="mu">${COMP[k].d}</span></button>`,
          )
          .join('')}
      </div>` +
      standingsHtml(),
  );

  document.querySelectorAll<HTMLButtonElement>('[data-start-cp]').forEach((btn) => {
    btn.addEventListener('click', () => {
      startRaceScreen(btn.dataset.startCp as CompoundKey);
    });
  });
  bindStandingsButtons();
}
