import { AT, CT, NM, PK, POINTS_TABLE, STY } from '../data/constants';
import { REGULATION_PRESETS } from '../data/events';
import { generateBotHelmet, TEAM_DATA } from '../data/teams';
import { CAL } from '../data/tracks';
import { store } from '../state/store';
import type {
  CarPartKey,
  CareerState,
  Category,
  CategoryData,
  ContractOffer,
  Driver,
  DriverAttributes,
  DriverStyle,
  PilotAppearance,
  RegulationWeights,
  Team,
} from '../state/types';
import { ovr } from '../utils/format';
import { clamp, pick, R, rnd } from '../utils/math';

export function computeCarRating(t: Team, reg: RegulationWeights): Team {
  t.car = t.m * reg.m + t.ae * reg.ae + t.su * reg.su;
  return t;
}

export function generateDriverName(G: CareerState, cc: string): string {
  const B = NM[cc] || NM.BR;
  let l = '';
  let k = 0;
  do {
    l = pick(B[1]);
  } while (G.us.has(l.toLowerCase()) && k++ < 40);
  G.us.add(l.toLowerCase());
  return `${pick(B[0])} ${l}`;
}

export function buildCategory(G: CareerState, cat: Category, includePlayer: boolean): CategoryData {
  const blueprints = TEAM_DATA[cat];
  const base = cat === 'F1' ? 92 : 78;
  const step = cat === 'F1' ? 2.2 : 2;
  const used = new Set<number>(includePlayer ? [G.num] : []);
  const prevTeams = G.C && G.C[cat] ? G.C[cat].T : null;

  const teams: Team[] = blueprints
    .map((bp, i) => {
      const lv = base - i * step;
      const old = prevTeams?.find((x) => x.n === bp.name);
      const t: Team = {
        i: 0,
        n: bp.name,
        m: 70,
        ae: 70,
        su: 70,
        re: 70,
        car: 70,
        s0: { m: 70, ae: 70, su: 70, re: 70 },
        livery: bp.livery,
      };
      PK.forEach(([k]) => {
        const fresh = lv + rnd(-6, 6);
        t[k] = clamp(Math.round(old ? old[k] * 0.6 + fresh * 0.4 : fresh), 40, 99);
      });
      t.s0 = { m: t.m, ae: t.ae, su: t.su, re: t.re };
      return computeCarRating(t, G.reg);
    })
    .sort((a, b) => b.car - a.car);

  teams.forEach((t, i) => {
    t.i = i;
  });

  const drivers: Driver[] = [];
  teams.forEach((t) => {
    for (let k = 0; k < 2; k++) {
      let n: number;
      do {
        n = 1 + Math.floor(R() * 99);
      } while (used.has(n));
      used.add(n);
      const lv = t.car - 10 + rnd(-6, 6);
      const a = {} as DriverAttributes;
      AT.forEach(([x]) => {
        a[x] = clamp(Math.round(lv + rnd(-8, 8)), 35, 92);
      });
      const cc = pick(CT)[0];
      drivers.push({
        name: generateDriverName(G, cc),
        num: n,
        a,
        t: t.i,
        pts: 0,
        cc,
        helmet: generateBotHelmet(n + t.i * 7 + k * 13, t.livery),
      });
    }
  });

  if (includePlayer) {
    if (G.tn) {
      const found = teams.findIndex((t) => t.n === G.tn);
      G.ti = Math.max(0, found);
    }
    G.tn = teams[G.ti].n;
    G.P.t = G.ti;
    G.P.pts = 0;
    drivers[G.ti * 2 + 1] = G.P;
  }

  return { T: teams, D: drivers };
}

export function buildWorld(G: CareerState): void {
  G.us = new Set([G.P.name.split(' ').slice(1).join(' ').toLowerCase()]);
  G.C = {
    F2: buildCategory(G, 'F2', G.cat === 'F2'),
    F1: buildCategory(G, 'F1', G.cat === 'F1'),
  };
  G.T = G.C[G.cat].T;
  G.D = G.C[G.cat].D;
  G.vc = G.cat;
  G.oc = 0;
}

export function createCareer(
  firstName: string,
  lastName: string,
  num: number,
  cc: string,
  sty: DriverStyle,
  appearance: PilotAppearance,
): CareerState {
  const a = {} as DriverAttributes;
  AT.forEach(([k]) => {
    a[k] = clamp(Math.round(58 + rnd(-3, 3) + (STY[sty].b[k] || 0)), 40, 99);
  });

  const G: CareerState = {
    cat: 'F2',
    s: 1,
    race: 0,
    tr: -1,
    preSeasonDone: false,
    trust: 5,
    fame: 0,
    focus: 'ae',
    tt: [],
    cf: 50,
    cr: 50,
    co: 50,
    ti: 8 + Math.floor(R() * 3),
    num,
    P: {
      name: `${firstName} ${lastName}`,
      num,
      cc,
      age: 19,
      sty,
      a,
      t: 0,
      pts: 0,
      isP: true,
      appearance,
    },
    us: new Set(),
    C: {} as Record<Category, CategoryData>,
    T: [],
    D: [],
    vc: 'F2',
    oc: 0,
    reg: { ...REGULATION_PRESETS[0] },
    ultimatum: null,
    midOffer: null,
    rr: () => {},
  };

  buildWorld(G);
  store.G = G;
  return G;
}

export function simOtherCategory(G: CareerState): void {
  const other: Category = G.cat === 'F2' ? 'F1' : 'F2';
  G.oc = (G.oc || 0) + 1;
  if (G.oc > CAL[other].length) return;
  const { T, D } = G.C[other];
  D.map((d) => [d, T[d.t].car * 0.55 + d.a.ritmo * 0.45 + rnd(-9, 9) - (R() < 0.06 ? 99 : 0)] as [Driver, number])
    .sort((a, b) => b[1] - a[1])
    .forEach((x, i) => {
      if (POINTS_TABLE[i]) x[0].pts += POINTS_TABLE[i];
    });
}

export function developCars(G: CareerState): string {
  const gps = CAL[G.cat];
  const K = 10 / gps.length;
  let tx = '';
  for (const c of ['F2', 'F1'] as Category[]) {
    G.C[c].T.forEach((t) => {
      const my = c === G.cat && t.i === G.ti;
      const before = PK.map(([k]) => t[k]);
      if (my) {
        t[G.focus] = Math.min(99, t[G.focus] + rnd(0.3, 1.1) * K * (0.6 + G.trust / 10));
        PK.forEach(([k]) => {
          if (k !== G.focus) t[k] = Math.min(99, t[k] + rnd(0, 0.5) * K);
        });
      } else {
        PK.forEach(([k]) => {
          if (R() < 0.5) t[k] = Math.min(99, t[k] + rnd(0.2, 1.2) * K * (1.25 - t.i * 0.04));
        });
      }
      computeCarRating(t, G.reg);
      if (my) {
        tx = PK.map(([k, l], j) => [l, t[k] - before[j]] as [string, number])
          .filter((x) => x[1] > 0.2)
          .map((x) => `${x[0]} +${x[1].toFixed(1)}`)
          .join(', ');
      }
    });
  }
  return tx;
}

export function applyPreSeasonTest(G: CareerState, part: CarPartKey): string[] {
  const t = G.T[G.ti];
  const fx: string[] = [];
  if (part === 'm') {
    t.m = Math.min(99, t.m + 2.5);
    t.re = Math.min(99, t.re + 0.8);
    fx.push('Motor +2.5', 'Confiabilidade +0.8');
  } else if (part === 'ae') {
    t.ae = Math.min(99, t.ae + 2.5);
    fx.push('Aerodinâmica +2.5');
  } else if (part === 'su') {
    t.su = Math.min(99, t.su + 2.5);
    fx.push('Suspensão +2.5');
  } else {
    t.re = Math.min(99, t.re + 3.0);
    t.su = Math.min(99, t.su + 1.0);
    fx.push('Confiabilidade +3.0', 'Suspensão +1.0');
  }
  computeCarRating(t, G.reg);
  G.preSeasonDone = true;
  return fx;
}

/**
 * Checks board pressure / ultimatum and mid-season contract offers after each race.
 */
export function evaluateCareerEventsAfterRace(G: CareerState, finishPos: number, dnf: boolean): string[] {
  const notes: string[] = [];
  const gps = CAL[G.cat];

  // 1. Evaluate active ultimatum
  if (G.ultimatum && G.ultimatum.active) {
    if (!dnf && finishPos <= G.ultimatum.targetPos) {
      G.ultimatum = null;
      G.trust = clamp(G.trust + 3, 0, 10);
      notes.push(`Ultimato cumprido! Você terminou em P${finishPos} e recuperou a confiança da diretoria (+3).`);
    } else {
      G.ultimatum.racesLeft--;
      if (G.ultimatum.racesLeft <= 0) {
        // Demoted to bottom team in same category!
        G.ultimatum = null;
        const bottomIdx = G.T.length - 1;
        if (G.ti !== bottomIdx) {
          const oldTeam = G.T[G.ti];
          const newTeam = G.T[bottomIdx];
          // Swap player into bottom team
          const swapDriver = G.D.find((d) => d.t === bottomIdx && !d.isP);
          if (swapDriver) swapDriver.t = G.ti;
          G.ti = bottomIdx;
          G.tn = newTeam.n;
          G.P.t = bottomIdx;
          G.trust = 4;
          notes.push(
            `Demissão! A ${oldTeam.n} rescindiu seu contrato após o ultimato. Você assinou de emergência com a ${newTeam.n}.`,
          );
        } else {
          G.trust = 3;
          notes.push('A diretoria deu uma última advertência após o ultimato não cumprido.');
        }
      } else {
        notes.push(
          `Pressão da diretoria: resta ${G.ultimatum.racesLeft} corrida para terminar em P${G.ultimatum.targetPos} ou melhor!`,
        );
      }
    }
  } else if (G.trust <= 2 && G.race < gps.length - 2) {
    // Trigger new Board Ultimatum
    const targetPos = clamp(Math.round((G.ti + 1) * 1.4), 5, 14);
    G.ultimatum = { targetPos, racesLeft: 2, active: true };
    notes.push(
      `ULTIMATO DA DIRETORIA: Confiança muito baixa! Alcance P${targetPos} ou melhor nas próximas 2 corridas sob risco de demissão.`,
    );
  }

  // 2. Mid-Season Contract Negotiation if fame is high around mid-season
  const midPoint = Math.floor(gps.length / 2);
  if (!G.midOffer && G.race >= midPoint && G.race <= midPoint + 2 && G.fame >= 28 && G.ti > 0) {
    const betterTeams = G.T.filter((t) => t.i < G.ti && t.car > G.T[G.ti].car + 2);
    if (betterTeams.length > 0 && R() < 0.65) {
      const target = pick(betterTeams);
      G.midOffer = {
        cat: G.cat,
        teamName: target.n,
        teamIndex: target.i,
        carLevel: Math.round(target.car),
        rank: target.i + 1,
      };
      notes.push(`Sondagem no Paddock! A equipe ${target.n} entrou em contato com uma proposta imediata.`);
    }
  }

  return notes;
}

export function acceptMidSeasonOffer(G: CareerState): string {
  const offer = G.midOffer;
  if (!offer) return '';
  const oldTeam = G.T[G.ti].n;
  const swapDriver = G.D.find((d) => d.t === offer.teamIndex && !d.isP);
  if (swapDriver) swapDriver.t = G.ti;
  G.ti = offer.teamIndex;
  G.tn = offer.teamName;
  G.P.t = offer.teamIndex;
  G.trust = 6;
  G.ultimatum = null;
  G.midOffer = null;
  return `Você trocou a ${oldTeam} pela ${offer.teamName} no meio da temporada!`;
}

export function prepareEndSeason(G: CareerState): {
  pos: number;
  oldOvr: number;
  newOvr: number;
  perf: number;
  pot: number;
  wonDrivers: boolean;
  wonConstructors: boolean;
  offers: ContractOffer[];
  standings: Driver[];
} {
  const r = [...G.D].sort((a, b) => b.pts - a.pts);
  const pos = r.indexOf(G.P) + 1;
  const P = G.P;
  const oldOvr = ovr(P.a);

  const tp = G.T.map((t) => ({
    n: t.n,
    p: G.D.filter((d) => d.t === t.i).reduce((s, d) => s + d.pts, 0),
  })).sort((a, b) => b.p - a.p);

  const wonDrivers = pos === 1;
  const wonConstructors = tp[0].n === G.tn;
  if (wonDrivers) G.tt.push(['Pilotos', G.cat, G.s]);
  if (wonConstructors) G.tt.push(['Construtores', G.cat, G.s]);

  P.age = (P.age || 19) + 1;
  const gr = P.age <= 23 ? [1, 4] : P.age <= 29 ? [-1, 1] : P.age <= 33 ? [-2, 0] : [-3, -1];
  AT.forEach(([k]) => {
    P.a[k] = clamp(P.a[k] + gr[0] + Math.round(R() * (gr[1] - gr[0])), 35, 99);
  });

  const newOvr = ovr(P.a);
  const pot = clamp((newOvr + (P.age <= 23 ? 6 : P.age <= 27 ? 3 : P.age >= 33 ? -6 : 0) - 45) * 2, 0, 100);
  const perf = clamp(100 - (pos - 1) * 4.5, 0, 100);
  const Rt = perf * 0.5 + G.fame * 0.25 + pot * 0.25;

  const O: ContractOffer[] = [];
  if (P.age < 40) {
    (['F2', 'F1'] as Category[]).forEach((c) => {
      if (c === 'F2' && G.cat === 'F1') return;
      G.C[c].T.forEach((t) => {
        const rq = c === G.cat ? 78 - t.i * 7 : 95 - t.i * 6;
        const cur = c === G.cat && t.n === G.tn;
        if (Rt >= rq - (cur ? 10 : 0) && (cur || R() < 0.8)) {
          O.push({ c, t });
        }
      });
    });
  }

  const offers = [
    ...O.filter((o) => o.c === 'F1').slice(0, G.cat === 'F1' ? 5 : 3),
    ...O.filter((o) => o.c === 'F2').slice(0, 2),
  ];
  const cu = O.find((o) => o.c === G.cat && o.t.n === G.tn);
  if (cu && !offers.includes(cu)) offers.push(cu);
  offers.sort((a, b) => (a.c === 'F1' ? 0 : 1) - (b.c === 'F1' ? 0 : 1) || a.t.i - b.t.i);

  store.OF = offers;
  return { pos, oldOvr, newOvr, perf, pot, wonDrivers, wonConstructors, offers, standings: r };
}

/**
 * Advance to next season with FIA Regulation Change shuffling team hierarchy.
 */
export function startNextSeason(G: CareerState): { regChanged: boolean; regDesc: string } {
  G.s++;
  G.race = 0;
  G.tr = -1;
  G.preSeasonDone = false;
  G.ultimatum = null;
  G.midOffer = null;

  // FIA Regulation change every 2 seasons (or 45% chance between seasons)
  let regChanged = false;
  if (G.s >= 2 && (G.s % 2 === 0 || R() < 0.45)) {
    const others = REGULATION_PRESETS.filter((r) => r.description !== G.reg.description);
    G.reg = { ...pick(others) };
    regChanged = true;
  }

  buildWorld(G);
  return { regChanged, regDesc: G.reg.description };
}
