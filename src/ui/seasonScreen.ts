import { AT, CN, POINTS_TABLE } from '../data/constants';
import { CAL } from '../data/tracks';
import {
  developCars,
  evaluateCareerEventsAfterRace,
  prepareEndSeason,
  simOtherCategory,
  startNextSeason,
} from '../sim/career';
import { finalRanking } from '../sim/raceSim';
import { store } from '../state/store';
import type { AttrKey } from '../state/types';
import { rowHtml, sn, teamSwatch } from '../utils/format';
import { clamp, pick, R } from '../utils/math';
import { showCreateScreen } from './createScreen';
import { showHubScreen } from './hubScreen';
import { $, headerHtml, setAppHtml } from './shared';

export function showPostRaceScreen(): void {
  const G = store.G;
  const W = store.W;
  const S = store.S;
  if (!G || !W || !S) return;

  const r = finalRanking(S);
  r.forEach((c, i) => {
    if (!c.dnf && POINTS_TABLE[i]) c.d.pts += POINTS_TABLE[i];
  });
  simOtherCategory(G);
  const dv = developCars(G);

  const pi = r.indexOf(S.pl) + 1;
  const gp = CAL[G.cat][G.race][0];
  const g0 = W.grid.indexOf(G.P) + 1;

  // Confidence updates
  const dl = S.pl.dnf
    ? -10
    : clamp((g0 - pi) * 1.2, -8, 10) + (pi === 1 ? 6 : pi <= 3 ? 3 : 0) - S.errs * 2;
  G.cf = clamp(G.cf + dl + (50 - G.cf) * 0.1, 0, 100);
  G.co = clamp(G.co + S.ov * 1.5 - S.cont * 4 + (50 - G.co) * 0.05, 0, 100);
  G.cr = clamp(G.cr + (S.raining ? (pi <= g0 ? 4 : -3) : 0) + (50 - G.cr) * 0.05, 0, 100);
  G.last = {
    pos: S.pl.dnf ? 99 : pi,
    dnf: S.pl.dnf,
    grid: g0,
    errs: S.errs,
    cont: S.cont,
    win: !S.pl.dnf && pi === 1,
  };

  // Fame boost on strong finishes
  if (!S.pl.dnf && pi <= 3) G.fame = clamp(G.fame + (pi === 1 ? 5 : 2), 0, 100);

  G.race++;

  // Race XP
  const gps = CAL[G.cat];
  let xp = '';
  if (G.race % (gps.length > 10 ? 4 : 2) === 0) {
    const cd: AttrKey[] = AT.map((x) => x[0]);
    const n = 1 + (R() < 0.5 ? 1 : 0);
    const ks: AttrKey[] = [];
    if (S.raining) cd.push('chuva', 'chuva');
    if (S.ov >= 2) cd.push('ultra', 'ultra');
    while (ks.length < n) {
      const k = pick(cd);
      if (!ks.includes(k)) ks.push(k);
    }
    xp = ks
      .map((k) => {
        G.P.a[k] = Math.min(99, G.P.a[k] + 1);
        return `${AT.find((x) => x[0] === k)![1]} +1`;
      })
      .join(', ');
  }

  // Evaluate career events (Board Ultimatum & Mid-Season Contract Offer)
  const careerNotes = evaluateCareerEventsAfterRace(G, pi, S.pl.dnf);

  const w = r[0];
  const hlHtml = [...S.hl]
    .sort((a, b) => a[0] - b[0])
    .slice(0, 9)
    .map((x) => `<div>Volta ${x[0]}: ${x[1]}.</div>`)
    .join('');

  const meText = S.pl.dnf
    ? 'Você abandonou a corrida.'
    : `Você largou em P${g0} e terminou em P${pi}${
        pi < g0 ? `, ganhando ${g0 - pi} posições` : pi > g0 ? `, perdendo ${pi - g0} posições` : ''
      }.${S.pl.penaltySec > 0 ? ` (Inclui +${S.pl.penaltySec}s de penalidade)` : ''}`;

  const rw = (c: (typeof r)[number], i: number) => {
    const team = G.T[c.d.t];
    return `<tr class="${c === S.pl ? 'me' : ''}">
      <td>${i + 1}</td>
      <td>${sn(c.d)}</td>
      <td class="mu">${team ? teamSwatch(team) + team.n : ''}</td>
      <td>${c.dnf ? 'abandono' : POINTS_TABLE[i] ? `+${POINTS_TABLE[i]}` : ''}</td>
    </tr>`;
  };

  setAppHtml(
    headerHtml() +
      `<div class="card">
        <h2>Resultado do GP ${gp}</h2>
        <button class="b pri" id="post-next">Continuar</button>
        <p><b style="font-size:1.75rem">${S.pl.dnf ? 'Abandono' : `P${pi}`}</b></p>
        ${xp ? `<p>Experiência de corrida: <b>${xp}</b></p>` : ''}
        ${dv ? `<p>Desenvolvimento do carro: <b>${dv}</b></p>` : ''}
        <p>Confiança do piloto: <b>${dl > 0 ? '+' : ''}${Math.round(dl)}</b> (agora ${Math.round(G.cf)}/100).</p>
        ${
          careerNotes.length
            ? `<div class="card alert-warn">${careerNotes.map((n) => `<div><b>${n}</b></div>`).join('')}</div>`
            : ''
        }
        <h3>Highlights</h3>
        <div class="mu" style="margin-bottom:10px">
          <div>Vitória de ${sn(w.d)} (${G.T[w.d.t].n}). Pódio: ${r
            .slice(0, 3)
            .map((c) => sn(c.d))
            .join(', ')}.</div>
          ${hlHtml}
          <div>${meText}${S.ov ? ` Ultrapassagens suas: ${S.ov}.` : ''}${S.errs ? ` Erros e toques seus: ${S.errs}.` : ''}</div>
        </div>
        <table>
          ${r.slice(0, 10).map(rw).join('')}
          ${pi > 10 ? rw(S.pl, pi - 1) : ''}
        </table>
        <h3 style="margin-top:12px">Histórico do piloto na corrida</h3>
        <div class="mu" style="max-height:220px;overflow:auto">${S.log
          .slice()
          .reverse()
          .map((m) => `<div>${m}</div>`)
          .join('')}</div>
      </div>`,
  );

  $('#post-next')?.addEventListener('click', () => showHubScreen());
}

export function showEndSeasonScreen(): void {
  const G = store.G;
  if (!G) return;

  const res = prepareEndSeason(G);
  const P = G.P;

  const ttl =
    (res.wonDrivers
      ? `<h2 style="color:var(--ac)">🏆 Campeão de Pilotos da ${CN(G.cat)}!</h2>`
      : '') +
    (res.wonConstructors
      ? `<h2 style="color:var(--ac)">🏆 Campeão de Construtores da ${CN(G.cat)} com a ${G.tn}!</h2>`
      : '');

  const topTable = `<table>${res.standings
    .slice(0, 5)
    .map((d, i) => rowHtml(i + 1, d, d.pts, G.T))
    .join('')}${
    res.pos > 5 ? rowHtml(res.pos, P, P.pts, G.T) : ''
  }</table>`;

  const offersHtml = res.offers.length
    ? `<div class="card">
        <h2>Propostas de contrato</h2>
        <p class="mu">Equipes interessadas nos seus resultados, na sua fama e no seu potencial. Ao trocar de equipe, a pintura do seu carro e o seu macacão mudam automaticamente!</p>
        ${res.offers
          .map(
            (o, i) => `<div class="card">
              <b>${teamSwatch(o.t)}${o.t.n}</b>
              <span class="mu">(${CN(o.c)}${
                o.c === G.cat && o.t.n === G.tn ? ', renovação' : o.c !== G.cat ? ', promoção' : ''
              })</span><br />
              Carro: nível ${Math.round(o.t.car)}, ${o.t.i + 1}º de ${G.C[o.c].T.length} equipes.
              Motor ${Math.round(o.t.m)}, aerodinâmica ${Math.round(o.t.ae)}, suspensão ${Math.round(o.t.su)}, confiabilidade ${Math.round(o.t.re)}.<br />
              <button class="b pri" data-sign="${i}">Assinar com ${o.t.n}</button>
            </div>`,
          )
          .join('')}
      </div>`
    : `<div class="card">
        <h2>Fim de carreira</h2>
        <p>${(P.age || 19) >= 40 ? 'Aos 40 anos, você anuncia a aposentadoria.' : 'Nenhuma equipe quis renovar o seu contrato.'}</p>
        <button class="b pri" id="restart-career">Nova carreira</button>
      </div>`;

  setAppHtml(
    headerHtml() +
      `<div class="card">
        ${ttl}
        <h2>Fim da temporada ${G.s}</h2>
        <p>Você terminou em <b>P${res.pos}</b> com ${P.pts} pontos. Overall: ${res.oldOvr} para ${res.newOvr}, agora com ${P.age} anos.</p>
        <div class="mu">Resultados: ${Math.round(res.perf)}/100 • Fama: ${G.fame}/100 • Potencial: ${Math.round(res.pot)}/100.</div>
        ${topTable}
      </div>` +
      offersHtml,
  );

  $('#restart-career')?.addEventListener('click', () => showCreateScreen());

  document.querySelectorAll<HTMLButtonElement>('[data-sign]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.sign);
      const o = store.OF[idx];
      if (!o) return;
      const pm = o.c !== G.cat;
      G.cat = o.c;
      G.tn = o.t.n;

      const { regChanged, regDesc } = startNextSeason(G);

      setAppHtml(
        headerHtml() +
          `<div class="card">
            <h2>Contrato assinado</h2>
            <p><b style="color:var(--ac)">Deu certo.</b> Você assinou com <b>${teamSwatch(o.t)}${o.t.n}</b> na ${CN(o.c)}${
              pm ? ', uma promoção na carreira' : ''
            }.</p>
            ${
              regChanged
                ? `<div class="card alert-accent"><h3>📜 Mudança de Regulamento da FIA!</h3><p>A FIA alterou o regulamento técnico para a Temporada ${G.s}: <b>${regDesc}</b>. A ordem de forças das equipes foi embaralhada!</p></div>`
                : `<p class="mu">Regulamento vigente: ${regDesc}</p>`
            }
            <button class="b pri" id="go-next-s">Ir para a Temporada ${G.s}</button>
          </div>`,
      );
      $('#go-next-s')?.addEventListener('click', () => showHubScreen());
    });
  });
}
