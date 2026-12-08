import { AT, CN, PK, STY } from '../data/constants';
import { PRE_SEASON_TESTS } from '../data/events';
import { CAL } from '../data/tracks';
import { drawF1Car } from '../render/carRenderer';
import { renderHelmetFrontSvg, renderPilotAvatarSvg } from '../render/helmetRenderer';
import { acceptMidSeasonOffer, applyPreSeasonTest } from '../sim/career';
import { createWeekend } from '../sim/weekend';
import { store } from '../state/store';
import type { AttrKey, CarPartKey, CareerState } from '../state/types';
import { flag, ovr, teamSwatch } from '../utils/format';
import { R } from '../utils/math';
import { defaultAppearance, mountPilotCustomizer } from './helmetEditor';
import { showEndSeasonScreen } from './seasonScreen';
import {
  $,
  bindStandingsButtons,
  headerHtml,
  setAppHtml,
  showFeedback,
  standingsHtml,
} from './shared';
import { showWeekendScreen } from './weekendScreen';

function titlesHtml(G: CareerState): string {
  const a = G.tt.filter((x) => x[0] === 'Pilotos');
  const b = G.tt.filter((x) => x[0] === 'Construtores');
  if (!a.length && !b.length) return '';
  return `<p><b style="color:var(--ac)">${
    a.length ? `Campeão de Pilotos: ${a.map((x) => `${CN(x[1])} T${x[2]}`).join(', ')}` : ''
  }${a.length && b.length ? '<br/>' : ''}${
    b.length ? `Campeão de Construtores: ${b.map((x) => `${CN(x[1])} T${x[2]}`).join(', ')}` : ''
  }</b></p>`;
}

function confidenceHtml(G: CareerState): string {
  return (
    [
      ['Confiança geral', G.cf],
      ['Confiança na chuva', G.cr],
      ['Confiança nas ultrapassagens', G.co],
    ] as [string, number][]
  )
    .map(
      ([l, v]) =>
        `<div style="display:flex;justify-content:space-between"><span>${l}</span><b>${Math.round(v)}</b></div><div class="bar"><i style="width:${v}%"></i></div>`,
    )
    .join('');
}

function carBoxHtml(G: CareerState): string {
  const T = G.T;
  const t = T[G.ti];
  const rk = [...T].sort((a, b) => b.car - a.car).findIndex((x) => x.i === G.ti) + 1;
  const gap = Math.max(...T.map((x) => x.car)) - t.car;
  const pc = gap * 0.121;
  const pr = (d: (typeof G.D)[number]) => T[d.t].car * 0.55 + d.a.ritmo * 0.45;
  const cp = [...G.D].sort((a, b) => pr(b) - pr(a)).indexOf(G.P) + 1;

  const rows = PK.map(([k, l]) => {
    const r = [...T].sort((a, b) => b[k] - a[k]).findIndex((x) => x.i === G.ti) + 1;
    const d = t[k] - t.s0[k];
    return `<div style="display:flex;justify-content:space-between"><span>${l} <span class="mu">(${r}º${
      d >= 0.5 ? `, +${d.toFixed(1)} na temporada` : ''
    })</span></span><b>${Math.round(t[k])}</b></div><div class="bar"><i style="width:${t[k]}%"></i></div>`;
  }).join('');

  return `<h3 style="margin-top:14px">${teamSwatch(t)}Seu carro — ${t.n}</h3>
    <div style="background:var(--sf2);border:1px solid var(--ln);border-radius:8px;padding:6px;margin:8px 0;text-align:center">
      <canvas id="hub-car-preview" width="320" height="104" style="width:100%;max-width:320px;height:auto;display:inline-block"></canvas>
    </div>
    ${rows}
    <div class="mu">Nível geral <b>${Math.round(t.car)}</b>: ${rk}º entre ${T.length} equipes. ${
      gap > 0.5
        ? `Cerca de ${pc.toFixed(1)}% mais lento que o melhor carro (≈ ${(pc * 0.8).toFixed(1)}s/volta).`
        : 'Você tem um dos melhores carros.'
    } Ritmo do conjunto: ${cp}º de ${G.D.length}.</div>
    <div class="mu" style="font-size:0.85rem;margin-top:4px">${G.reg.description}</div>
    <h3 style="margin-top:12px">Foco de desenvolvimento</h3>
    <div>${PK.map(([k, l]) => `<button class="b ${G.focus === k ? 'on' : ''}" data-focus="${k}">${l}</button>`).join('')}</div>
    <div class="mu">${PK.find((p) => p[0] === G.focus)![2]}</div>`;
}

function showPreSeasonScreen(G: CareerState): void {
  setAppHtml(
    headerHtml() +
      `<div class="card">
        <h2>Testes de Pré-Temporada — Temporada ${G.s}</h2>
        <p class="mu">Antes da 1ª corrida com a <b>${G.T[G.ti].n}</b>, escolha o programa de testes inicial do carro para ganhar um bônus de desenvolvimento.</p>
        <p class="mu"><b>Regulamento FIA atual:</b> ${G.reg.description}</p>
        <div>
          ${PRE_SEASON_TESTS.map(
            (t) =>
              `<button class="b" style="display:block;width:100%" data-pre="${t.id}"><b>${t.title}</b><br /><span class="mu">${t.desc}</span></button>`,
          ).join('')}
        </div>
      </div>`,
  );

  document.querySelectorAll<HTMLButtonElement>('[data-pre]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const part = btn.dataset.pre as CarPartKey;
      const fx = applyPreSeasonTest(G, part);
      showFeedback(
        'Testes de Pré-Temporada concluídos',
        1,
        `Os engenheiros da ${G.T[G.ti].n} validaram o pacote inicial com sucesso!`,
        fx,
        () => showHubScreen(),
      );
    });
  });
}

function showTrainScreen(G: CareerState): void {
  setAppHtml(
    headerHtml() +
      `<div class="card">
        <h2>Foco de treino da ${G.race ? 'segunda' : 'primeira'} metade da temporada</h2>
        <p class="mu">Escolha um atributo para evoluir. É um foco por metade da temporada.</p>
        <div>
          ${AT.map(([k, l]) => `<button class="b" data-tr="${k}">${l} (${G.P.a[k]})</button>`).join('')}
        </div>
      </div>`,
  );

  document.querySelectorAll<HTMLButtonElement>('[data-tr]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const k = btn.dataset.tr as AttrKey;
      const a = G.P.a;
      const o = ovr(a);
      const b = a[k];
      const l = AT.find((x) => x[0] === k)![1];
      a[k] = Math.min(99, b + 3 + Math.floor(R() * 3));
      G.tr = G.race;
      showFeedback(
        'Foco de treino',
        a[k] > b,
        `Seu treino em ${l} rendeu +${a[k] - b}.`,
        [`${l}: ${b} para ${a[k]}`, `Overall: ${o} para ${ovr(a)}`],
        () => showHubScreen(),
      );
    });
  });
}

function openPilotEditorModal(G: CareerState): void {
  const modal = $('#modal');
  if (!modal) return;
  if (!G.P.appearance) G.P.appearance = defaultAppearance();
  const team = G.T[G.ti];

  modal.className = 'on';
  modal.innerHTML = `<div class="card">
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
      <h3>Editor de Piloto & Capacete</h3>
      <button class="b pri" id="close-pilot-ed">Salvar & Fechar</button>
    </div>
    <div id="hub-pilot-customizer"></div>
  </div>`;

  const host = $('#hub-pilot-customizer');
  if (host) {
    mountPilotCustomizer(host, G.P.appearance, team.livery, () => G.P.num);
  }

  $('#close-pilot-ed')?.addEventListener('click', () => {
    modal.className = '';
    modal.innerHTML = '';
    showHubScreen();
  });
}

export function showHubScreen(): void {
  const G = store.G;
  if (!G) return;
  G.rr = showHubScreen;

  const gps = CAL[G.cat];
  if (G.race >= gps.length) {
    showEndSeasonScreen();
    return;
  }

  if (G.race === 0 && !G.preSeasonDone) {
    showPreSeasonScreen(G);
    return;
  }

  if ((G.race === 0 || G.race === gps.length >> 1) && G.tr !== G.race) {
    showTrainScreen(G);
    return;
  }

  const P = G.P;
  const gp = gps[G.race];
  const team = G.T[G.ti];
  const appearance = P.appearance || defaultAppearance();

  const ultimatumBanner =
    G.ultimatum && G.ultimatum.active
      ? `<div class="card alert-warn">
          <h3>⚠️ Ultimato da Diretoria</h3>
          <p>Sua confiança está crítica (<b>${G.trust}/10</b>). A equipe exige terminar em <b>P${G.ultimatum.targetPos} ou melhor</b> nas próximas <b>${G.ultimatum.racesLeft} corrida(s)</b> sob risco de demissão!</p>
        </div>`
      : '';

  const midOfferBanner = G.midOffer
    ? `<div class="card alert-accent">
        <h3>📩 Proposta de Contrato no Meio da Temporada!</h3>
        <p>Sua fama chamou atenção no paddock! A <b>${G.midOffer.teamName}</b> (carro nível ${G.midOffer.carLevel}, ${G.midOffer.rank}º do grid) quer contratar você imediatamente.</p>
        <button class="b pri" id="accept-mid">Assinar com ${G.midOffer.teamName} agora</button>
        <button class="b" id="decline-mid">Recusar e manter foco</button>
      </div>`
    : '';

  setAppHtml(
    headerHtml() +
      ultimatumBanner +
      midOfferBanner +
      `<div class="g2">
        <div class="card">
          <div class="pilot-header">
            ${renderPilotAvatarSvg(appearance, team.livery, P.num, 76)}
            ${renderHelmetFrontSvg(appearance.helmet, P.num, 72)}
            <div>
              <h2 style="margin:0">${flag(P.cc)} ${P.name} #${P.num}</h2>
              <div class="mu">${STY[P.sty || 'consistente'].n} • ${P.age || 19} anos • ${team.n}</div>
              <div style="margin-top:4px"><b style="font-size:1.75rem">${ovr(P.a)}</b> <span class="mu">overall • Fama: ${G.fame} • Confiança equipe: ${G.trust}/10</span></div>
            </div>
          </div>
          <div style="margin-bottom:10px">
            <button class="b" id="open-editor">🎨 Editar Piloto / Capacete</button>
          </div>
          ${titlesHtml(G)}
          ${confidenceHtml(G)}
          ${AT.map(
            ([k, l]) =>
              `<div style="display:flex;justify-content:space-between"><span>${l}</span><b>${P.a[k]}</b></div><div class="bar"><i style="width:${P.a[k]}%"></i></div>`,
          ).join('')}
          ${carBoxHtml(G)}
        </div>

        <div class="card">
          <h2>GP ${gp[0]}</h2>
          <p class="mu">Corrida ${G.race + 1} de ${gps.length} • ${gp[2]} voltas</p>
          <p class="mu">Na corrida você pode alternar livremente entre o <b>Modo Pit Wall</b> (estratégia até 8x) e o <b>Modo Pilotagem Top-Down</b> (volante em tempo real a 60 FPS).</p>
          <button class="b pri" id="start-wk" style="font-size:1.05rem;padding:10px 18px">Começar o fim de semana</button>
        </div>
      </div>` +
      standingsHtml(),
  );

  const previewCv = $('#hub-car-preview') as HTMLCanvasElement | null;
  if (previewCv) {
    const pctx = previewCv.getContext('2d');
    if (pctx) {
      pctx.clearRect(0, 0, previewCv.width, previewCv.height);
      drawF1Car(pctx, {
        x: previewCv.width / 2,
        y: previewCv.height / 2,
        angle: 0,
        livery: team.livery,
        compound: 's',
        steerAngle: 0,
        drsOpen: false,
        rainLightBlink: false,
        helmet: appearance.helmet,
        carNumber: P.num,
        wingDamage: 0,
        isPlayer: false,
        scale: 6.2,
      });
    }
  }

  $('#start-wk')?.addEventListener('click', () => {
    createWeekend(G);
    showWeekendScreen();
  });

  $('#open-editor')?.addEventListener('click', () => openPilotEditorModal(G));

  $('#accept-mid')?.addEventListener('click', () => {
    const msg = acceptMidSeasonOffer(G);
    showFeedback('Transferência no Meio da Temporada!', 1, msg, ['Confiança da equipe: 6/10', 'Novo carro e macacão liberados!'], () =>
      showHubScreen(),
    );
  });

  $('#decline-mid')?.addEventListener('click', () => {
    G.midOffer = null;
    G.trust = Math.min(10, G.trust + 1);
    showFeedback('Lealdade à Equipe', 1, 'Você recusou a sondagem e a sua equipe atual valorizou o comprometimento.', ['Confiança da equipe: +1'], () =>
      showHubScreen(),
    );
  });

  document.querySelectorAll<HTMLButtonElement>('[data-focus]').forEach((btn) => {
    btn.addEventListener('click', () => {
      G.focus = btn.dataset.focus as CarPartKey;
      showHubScreen();
    });
  });

  bindStandingsButtons();
}
