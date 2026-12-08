import { AT, COMP, SETUPS } from '../data/constants';
import { EVS, getContextualEvents, pressQ } from '../data/events';
import { CAL } from '../data/tracks';
import { store } from '../state/store';
import type { CareerState, CompoundKey, Driver, EventOutcomeEffects, WeekendState } from '../state/types';
import { clamp, pick, R, rnd } from '../utils/math';

export function expectedPos(G: CareerState, f: (d: Driver) => number): number {
  return (
    G.D.map((d) => [d, f(d)] as [Driver, number])
      .sort((a, b) => b[1] - a[1])
      .findIndex((e) => e[0].isP) + 1
  );
}

export function createWeekend(G: CareerState): WeekendState {
  const ctxEvs = getContextualEvents(G);
  const ev = R() < 0.65 ? pick(ctxEvs.length && R() < 0.7 ? ctxEvs : EVS) : null;
  const W: WeekendState = {
    st: 0,
    mood: 0,
    carB: 0,
    pitB: 1,
    wk: 1,
    sp: 0,
    rain: R() < 0.3,
    ev,
    grid: [],
  };
  store.W = W;
  return W;
}

export function applyEventEffects(G: CareerState, W: WeekendState, o: EventOutcomeEffects): string[] {
  const L: string[] = [];
  if (o.m) {
    W.mood += o.m;
    L.push(`Moral: ${o.m > 0 ? '+' : ''}${o.m}`);
  }
  if (o.t) {
    G.trust = clamp(G.trust + o.t, 0, 10);
    L.push(`Confiança da equipe: ${o.t > 0 ? '+' : ''}${o.t}`);
  }
  if (o.f) {
    G.fame = clamp(G.fame + o.f, 0, 100);
    L.push(`Fama: ${o.f > 0 ? '+' : ''}${o.f} (agora ${G.fame})`);
  }
  if (o.cf) {
    G.cf = clamp(G.cf + o.cf, 0, 100);
    L.push(`Confiança do piloto: ${o.cf > 0 ? '+' : ''}${o.cf}`);
  }
  if (o.co) {
    G.co = clamp(G.co + o.co, 0, 100);
    L.push(`Confiança nas ultrapassagens: ${o.co > 0 ? '+' : ''}${o.co}`);
  }
  if (o.c) {
    W.carB += o.c;
    L.push(`Carro: +${o.c} no fim de semana`);
  }
  if (o.a) {
    const [k, d] = o.a;
    const label = AT.find((x) => x[0] === k)?.[1] || k;
    G.P.a[k] = clamp(G.P.a[k] + d, 35, 99);
    L.push(`${label}: ${d > 0 ? '+' : ''}${d}`);
  }
  return L;
}

export function runSetup(G: CareerState, W: WeekendState, idx: number) {
  const x = SETUPS[idx];
  const ep = expectedPos(G, (d) => G.T[d.t].car * 0.6 + d.a.ritmo * 0.4);
  const p = expectedPos(G, (d) => G.T[d.t].car * 0.6 + d.a.ritmo * 0.4 + (d.isP ? x[2] : 0) + rnd(-3, 3));
  W.sp = x[2];
  W.wk = x[3];
  W.st = 1;
  return {
    ok: p <= ep,
    text: `Você fechou o treino em P${p} (o esperado era P${ep}) com o ${x[0].toLowerCase()}.`,
    fx: [
      `Ritmo na corrida: ${x[2] ? (x[2] > 0 ? '+' : '') + x[2] : 'sem alteração'}`,
      `Desgaste dos pneus: ${x[3] > 1 ? '+15%' : x[3] < 1 ? '-15%' : 'normal'}`,
    ],
  };
}

export function runPress(G: CareerState, W: WeekendState, idx: number) {
  const q = W.q || pressQ(G);
  const o = q[1][idx];
  const fx: string[] = [];
  W.mood += o[1];
  G.trust = clamp(G.trust + o[2], 0, 10);
  W.st = 2;
  if (o[1]) fx.push(`Moral: ${o[1] > 0 ? '+' : ''}${o[1]}`);
  if (o[2]) fx.push(`Confiança da equipe: ${o[2] > 0 ? '+' : ''}${o[2]} (agora ${G.trust}/10)`);
  if (!fx.length) fx.push('Sem efeitos no fim de semana.');
  return { ok: o[4], text: o[3], fx };
}

export function runTeamMeeting(G: CareerState, W: WeekendState, idx: number) {
  let ok = 1;
  let text = '';
  let fx: string[] = [];
  if (idx === 0) {
    if (R() < G.trust / 12 + 0.15) {
      W.carB = 2;
      text = 'A equipe aprovou as peças novas.';
      fx = ['Carro: +2 no fim de semana'];
    } else {
      W.mood -= 1;
      ok = 0;
      text = 'A equipe negou o pedido por falta de verba e peças.';
      fx = ['Moral: -1'];
    }
  } else if (idx === 1) {
    W.pitB = 0.8;
    text = 'Os mecânicos treinaram a parada com você.';
    fx = ['Tempo no box: -20%'];
  } else {
    W.mood += 1;
    G.trust = clamp(G.trust + 1, 0, 10);
    text = 'Vocês alinharam a estratégia e o clima melhorou.';
    fx = ['Moral: +1', `Confiança da equipe: +1 (agora ${G.trust}/10)`];
  }
  W.st = 3;
  return { ok, text, fx };
}

export function runQualifying(G: CareerState, W: WeekendState, risk: boolean) {
  W.qm = '';
  const f = (d: Driver) => G.T[d.t].car + (d.isP ? W.carB : 0);
  const ep = expectedPos(G, (d) => f(d) * 0.6 + d.a.quali * 0.4 + (d.isP ? W.mood * 0.5 : 0));
  const sc = G.D.map((d) => {
    const car = f(d);
    let s = car * 0.6 + d.a.quali * 0.4 + rnd(-4, 4);
    if (d.isP) {
      s += W.mood * 0.5 + (G.cf - 50) * 0.06 + (risk ? 2 + rnd(-10, 10) : rnd(-3, 3));
      if (risk && R() < 0.18) {
        s -= 8;
        W.qm = 'Você errou na última curva. ';
      }
    }
    return [d, s] as [Driver, number];
  });
  W.grid = sc.sort((a, b) => b[1] - a[1]).map((x) => x[0]);
  const p = W.grid.indexOf(G.P) + 1;
  const df = ep - p;
  W.st = 4;
  return {
    ok: df >= 0,
    text: `${W.qm}Você largará em P${p} (o esperado era P${ep}). ${
      df > 0 ? `Ganhou ${df} posições` : df < 0 ? `Perdeu ${-df} posições` : 'Resultado dentro do esperado'
    } com a ${risk ? 'volta no limite' : 'volta segura'}.`,
  };
}

export function renderRaceInfoHtml(G: CareerState, W: WeekendState): string {
  const g = CAL[G.cat][G.race];
  const [, , laps, ab, ot] = g;
  const P = G.P;
  const su = G.T[G.ti].su;
  const lf = (k: CompoundKey) =>
    70 / (0.14 * (1.25 - P.a.pneus / 200) * (1.2 - su / 250) * COMP[k].wr * ab * W.wk * (30 / laps) * 50);
  const st = (...ks: CompoundKey[]) =>
    Math.max(1, Math.ceil(laps / (ks.reduce((s, k) => s + lf(k), 0) / ks.length)) - 1);
  const pcs = (k: CompoundKey) =>
    `${COMP[k].pc >= 0 ? '+' : ''}${(COMP[k].pc * 100).toFixed(1).replace('.', ',')}% de ritmo`;

  return `<div class="card">
    <h3>Informações da corrida</h3>
    <div class="mu">
      Distância: <b>${laps} voltas</b>.
      Asfalto: <b>${ab >= 1.1 ? 'abrasivo' : ab <= 0.9 ? 'liso' : 'abrasividade média'}</b> (${ab > 1 ? '+' : ''}${Math.round((ab - 1) * 100)}% de desgaste).
      Ultrapassagens: <b>${ot < 0.8 ? 'difíceis' : ot > 1 ? 'fáceis' : 'normais'}</b>.
      Previsão: <b>${W.rain ? 'chuva provável' : 'tempo seco'}</b>.
    </div>
    <table style="margin:8px 0">
      ${(['s', 'm', 'h'] as CompoundKey[])
        .map(
          (k) =>
            `<tr><td><span class="comp-dot" style="background:${COMP[k].color}"></span>${COMP[k].n}</td><td>dura cerca de ${Math.round(lf(k))} voltas</td><td>${pcs(k)}</td></tr>`,
        )
        .join('')}
    </table>
    <div class="mu">
      <b>Estratégias possíveis</b> (parada normal custa ~17s; sob Safety Car custa metade):<br>
      Ritmo: Macio e Médio, ${st('s', 'm')} parada(s).<br>
      Equilibrada: Médio e Duro, ${st('m', 'h')} parada(s).<br>
      Conservadora: Duro, ${st('h')} parada(s).
    </div>
  </div>`;
}
