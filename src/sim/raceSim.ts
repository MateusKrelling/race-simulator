import { COMP, CTX, SEG } from '../data/constants';
import { buildWorldTrack, CAL } from '../data/tracks';
import { enterDrivingMode, exitDrivingMode, stepPlayerPhysics } from '../physics/carPhysics';
import { store } from '../state/store';
import type {
  CareerState,
  CompoundKey,
  RaceCar,
  RaceControls,
  RaceModalOption,
  RaceState,
  WeekendState,
} from '../state/types';
import { sn } from '../utils/format';
import { clamp, isInSector, lerp, pick, R, rnd, sampleTrack, wrapU } from '../utils/math';

// Base sim rate: 0.00385 laps per 0.1s tick (~26s real-time lap at 1x, matching comfortable Top-Down ~245-275 u/s!).
// Note: Gap display uses * 80s (realistic F1 lap time equivalent ~80s).
const BASE_V = 0.00385;
const WEAR_SCALE = 5.2; // Keeps per-lap wear balance identical to original sim

export interface RaceCallbacks {
  onFinish: () => void;
  onModalChange: () => void;
  onUiUpdate: () => void;
}

let callbacks: RaceCallbacks = {
  onFinish: () => {},
  onModalChange: () => {},
  onUiUpdate: () => {},
};

export function setRaceCallbacks(cb: RaceCallbacks): void {
  callbacks = cb;
}

export function raceLog(S: RaceState, msg: string): void {
  const lap = Math.max(0, Math.floor(S.pl.p)) + 1;
  S.log.unshift(`<b>V${lap}</b> ${msg}`);
}

export function addHighlight(S: RaceState, text: string): void {
  const lap = Math.max(0, Math.floor(Math.max(...S.cars.map((c) => c.p)))) + 1;
  S.hl.push([lap, text]);
}

export function orderedCars(S: RaceState): RaceCar[] {
  return S.cars
    .filter((c) => !c.dnf)
    .sort((a, b) => b.p - a.p)
    .concat(S.cars.filter((c) => c.dnf));
}

export function finalRanking(S: RaceState): RaceCar[] {
  return S.cars.slice().sort((a, b) => {
    if (a.dnf !== b.dnf) return (a.dnf ? 1 : 0) - (b.dnf ? 1 : 0);
    // Apply time penalty (1s ≈ 0.0125 lap equivalent at 80s/lap)
    const aFin = a.fin !== null ? a.fin + a.penaltySec * 2 : 1e9;
    const bFin = b.fin !== null ? b.fin + b.penaltySec * 2 : 1e9;
    if (aFin !== bFin) return aFin - bFin;
    return b.p - b.penaltySec / 80 - (a.p - a.penaltySec / 80);
  });
}

export function createRaceState(G: CareerState, W: WeekendState, startCompound: CompoundKey): RaceState {
  const gp = CAL[G.cat][G.race];
  const [gpName, seed, laps, ab, ot] = gp;
  const track = buildWorldTrack(seed, gpName);

  const rainLap = W.rain ? Math.floor(rnd(0.15, 0.55) * laps) : 0;
  const rainEndLap = rainLap > 0 && R() < 0.65 ? Math.min(laps - 4, rainLap + Math.floor(rnd(8, 18))) : 0;

  const cars: RaceCar[] = W.grid.map((d, i) => {
    const startP = -i * 0.011;
    const lane = i % 2 === 0 ? -0.42 : 0.42;
    const s = sampleTrack(track, startP, lane * (track.trackWidth * 0.45));
    const strategyStops = R() < 0.55 ? 1 : 2;
    return {
      d,
      p: startP,
      v: BASE_V,
      w: 0,
      wet: false,
      cp: d.isP ? startCompound : pick(['s', 'm', 'm', 'h'] as const),
      bt: 100,
      pit: 0,
      dnf: false,
      fin: null,
      th: strategyStops === 1 ? rnd(70, 86) : rnd(55, 70),
      rx: Math.floor(rnd(1, 4)),
      stops: 0,
      lap: 0,
      fuel: 100,
      tireTemp: 88,
      brakeTemp: 320,
      wingDamage: 0,
      engineTemp: 96,
      penaltySec: 0,
      drsOpen: false,
      lateralLane: lane,
      targetLane: lane,
      wx: s.x,
      wy: s.y,
      wAngle: s.angle,
      wSteer: 0,
      wSpeed: 0,
      strategyStops,
    };
  });

  const pl = cars.find((c) => c.d.isP)!;
  const cr = [...G.T].sort((a, b) => b.car - a.car).findIndex((x) => x.i === G.ti) + 1;
  const mate = cars.find((c) => c.d.t === G.ti && !c.d.isP);

  const S: RaceState = {
    laps,
    ab,
    ot,
    hl: [],
    errs: 0,
    ov: 0,
    cont: 0,
    flag: 0,
    scMode: 'none',
    scTicks: 0,
    scCarP: 0.05,
    tick: 0,
    simAccum: 0,
    speed: 2,
    mode: 'pitwall',
    paused: false,
    done: false,
    ll: 0,
    lastEv: 0,
    raining: false,
    localizedRain: false,
    dryingTrack: false,
    wetness: 0,
    rainLap,
    rainEndLap,
    telemetryBlindLaps: 0,
    engineOverheatLaps: 0,
    cornerCutWarnings: 0,
    collisionWarnings: 0,
    pitRequested: false,
    pitRequestedCompound: null,
    log: [],
    ctl: { ag: 1, df: 0, ty: 1, ba: 1 },
    track,
    cars,
    pl,
    phys: {
      x: pl.wx,
      y: pl.wy,
      vx: 0,
      vy: 0,
      angle: pl.wAngle,
      speed: 0,
      steerAngle: 0,
      angularVel: 0,
      drsActive: false,
      ersActive: false,
      slipstream: 0,
      offTrack: false,
      onCurb: false,
      surface: 'asphalt',
      braking: false,
      lockingUp: false,
      gear: 1,
      rpm: 0.3,
      lateralOffset: 0,
      lastSplineIdx: 0,
      awaitingInput: true,
    },
    cr,
    mate,
    rafId: null,
    lastFrameTime: 0,
    skidMarks: [],
    particles: [],
    camX: pl.wx,
    camY: pl.wy,
    camZoom: 1.5,
    activeModal: null,
  };

  store.S = S;
  raceLog(S, 'Luzes apagadas! Boa corrida!');
  return S;
}

export function askRaceModal(S: RaceState, title: string, text: string, options: RaceModalOption[]): void {
  S.paused = true;
  S.activeModal = { title, text, options };
  callbacks.onModalChange();
}

export function answerRaceModal(S: RaceState, idx: number): void {
  if (!S.activeModal) return;
  const opt = S.activeModal.options[idx];
  if (!opt) return;
  const [ok, msg] = opt.action();
  raceLog(S, `${opt.label}. ${msg}`);
  S.activeModal.result = [ok, opt.label, msg];
  callbacks.onModalChange();
}

export function closeRaceModal(S: RaceState): void {
  S.activeModal = null;
  S.paused = false;
  S.lastEv = S.tick;
  callbacks.onModalChange();
}

export function setRaceControl(S: RaceState, k: keyof RaceControls, val: number): void {
  if (S.ctl[k] === val) return;
  S.ctl[k] = val;
  const seg = SEG.find((s) => s[0] === k)!;
  raceLog(S, `${seg[1]}: ${seg[2][val]}. ${CTX[k][val]}`);
}

export function toggleRaceMode(S: RaceState): void {
  if (S.done || S.pl.dnf) return;
  if (S.mode === 'pitwall') {
    enterDrivingMode(S);
    raceLog(S, 'Modo Pilotagem Top-Down ativado! Você assumiu o volante (1x tempo real).');
  } else {
    exitDrivingMode(S);
    raceLog(S, 'Retornou ao Pit Wall (estratégia e controle de velocidade liberados).');
  }
  callbacks.onUiUpdate();
}

export function startPitStop(
  S: RaceState,
  W: WeekendState,
  c: RaceCar,
  cp: CompoundKey,
  fixWing = false,
): void {
  // Under SC or VSC, pit stop time loss is roughly halved!
  const scDiscount = S.scMode !== 'none' ? 0.55 : 1;
  const wingExtra = fixWing && c.wingDamage > 0 ? 12 : 0;
  const penaltyExtra = c.d.isP && c.penaltySec > 0 ? Math.round(c.penaltySec * 2.5) : 0;

  c.pit = Math.max(12, Math.round(42 * (c.d.isP ? W.pitB : 1) * scDiscount) + wingExtra + penaltyExtra);
  c.pitTarget = cp;
  c.stops++;
  if (!c.d.isP) c.th = c.strategyStops === 1 ? rnd(70, 86) : rnd(55, 70);
  c.cp = cp;
  c.wet = cp === 'w';
  if (fixWing) c.wingDamage = 0;
  if (c.d.isP && c.penaltySec > 0) {
    raceLog(S, `Penalidade de +${c.penaltySec}s cumprida no box.`);
    c.penaltySec = 0;
  }
  if (c.d.isP) {
    S.pitRequested = false;
    S.pitRequestedCompound = null;
  }
}

export function getPitOptions(S: RaceState, W: WeekendState): RaceModalOption[] {
  const pl = S.pl;
  const scFactor = S.scMode !== 'none' ? 0.55 : 1;
  const estSec = Math.round(17 * W.pitB * scFactor + (pl.wingDamage > 0 ? 5 : 0) + pl.penaltySec);
  const choices: CompoundKey[] = S.raining ? ['w', 'm', 's'] : ['s', 'm', 'h'];
  return choices.map((k) => ({
    label: `${COMP[k].n} (${COMP[k].d})${pl.wingDamage > 0 ? ' + Trocar Asa' : ''}`,
    action: () => {
      if (S.mode === 'driving') {
        S.pitRequested = true;
        S.pitRequestedCompound = k;
        return [
          1,
          `Box agendado para pneus ${COMP[k].n.toLowerCase()} (~${estSec}s). O carro entrará automaticamente ao cruzar o pit lane.`,
        ];
      }
      startPitStop(S, W, pl, k, pl.wingDamage > 0);
      return [1, `Você perde cerca de ${estSec}s no box e sai com pneus ${COMP[k].n.toLowerCase()} novos.`];
    },
  }));
}

export function callPitModal(S: RaceState, W: WeekendState): void {
  const pl = S.pl;
  if (pl.pit > 0 || pl.dnf || S.done) return;
  askRaceModal(S, 'Box: escolha o pneu', 'Qual composto você quer colocar na próxima parada?', [
    ...getPitOptions(S, W),
    { label: 'Voltar para a pista', action: () => [1, 'Você decidiu não parar agora.'] },
  ]);
}

function triggerYellow(S: RaceState, text: string): void {
  S.flag = Math.max(S.flag, 120);
  raceLog(S, text);
  addHighlight(S, text);
}

function triggerSafetyCar(S: RaceState, W: WeekendState, mode: 'vsc' | 'sc', reason: string): void {
  if (S.scMode !== 'none') return;
  S.scMode = mode;
  S.scTicks = mode === 'sc' ? 220 : 140;
  const leader = orderedCars(S)[0];
  S.scCarP = leader ? leader.p + 0.03 : 0.05;

  const label = mode === 'sc' ? 'Safety Car na pista!' : 'Virtual Safety Car (VSC)!';
  raceLog(S, `${label} ${reason}`);
  addHighlight(S, `${label} ${reason}`);

  // Bots react strategically to SC/VSC
  S.cars.forEach((c) => {
    if (c.d.isP || c.dnf || c.pit > 0) return;
    if (c.w > 38 && S.laps - c.p > 4 && R() < (mode === 'sc' ? 0.65 : 0.45)) {
      startPitStop(S, W, c, S.raining ? 'w' : pick(['s', 'm', 'h'] as const));
    }
  });

  // Strategic Safety Car event for player
  if (!S.pl.dnf && S.pl.pit === 0 && !S.paused && S.laps - S.pl.p > 3) {
    askRaceModal(
      S,
      mode === 'sc' ? 'Safety Car Estratégico!' : 'Janela de Virtual Safety Car',
      `${reason} Parar no box agora custa cerca de METADE do tempo normal (~9s). Deseja aproveitar?`,
      [
        ...getPitOptions(S, W),
        { label: 'Ficar na pista (ganhar posição)', action: () => [1, 'Você permanece na pista priorizando posição de pista.'] },
      ],
    );
  }
}

function triggerRedFlag(S: RaceState): void {
  S.flag = 0;
  S.scMode = 'none';
  S.scTicks = 0;
  raceLog(S, 'Bandeira vermelha! Corrida interrompida.');
  addHighlight(S, 'Bandeira vermelha interrompe a corrida');
  const o = orderedCars(S).filter((x) => !x.dnf);
  o.forEach((c, i) => {
    c.p = o[0].p - i * 0.011;
    c.w = 0;
    c.pit = 0;
    c.wingDamage = 0;
    c.tireTemp = 88;
    if (!c.d.isP) {
      c.cp = S.raining ? 'w' : pick(['s', 'm', 'm', 'h'] as const);
      c.wet = c.cp === 'w';
    }
  });
  if (!S.pl.dnf && !S.paused) {
    askRaceModal(
      S,
      'Bandeira vermelha',
      'A corrida foi interrompida e todos trocam de pneus e reparam danos sem custo. Qual composto para a relargada?',
      (S.raining ? (['w'] as CompoundKey[]) : (['s', 'm', 'h'] as CompoundKey[])).map((k) => ({
        label: `${COMP[k].n} (${COMP[k].d})`,
        action: () => {
          S.pl.cp = k;
          S.pl.wet = k === 'w';
          return [1, `Você relargará com pneus ${COMP[k].n.toLowerCase()} novos e o pelotão compactado.`];
        },
      })),
    );
  }
}

function handleCrash(S: RaceState, W: WeekendState, A: RaceCar, B: RaceCar): void {
  A.p -= 0.04;
  B.p -= 0.04;
  let text = `Toque entre ${sn(A.d)} e ${sn(B.d)}.`;
  [A, B].forEach((c) => {
    if (R() < 0.22) {
      c.dnf = true;
      text += ` ${sn(c.d)} abandona.`;
    }
  });
  addHighlight(S, text);

  if (A.dnf || B.dnf) {
    const roll = R();
    if (roll < 0.22) triggerRedFlag(S);
    else if (roll < 0.68) triggerSafetyCar(S, W, 'sc', 'Carro parado em área perigosa.');
    else triggerSafetyCar(S, W, 'vsc', 'Fiscais removendo destroços da pista.');
  } else if (R() < 0.4) {
    triggerYellow(S, 'Detritos na pista: bandeira amarela.');
  }

  const me = A.d.isP ? A : B.d.isP ? B : null;
  if (me) {
    S.errs++;
    S.cont++;
    if (!me.dnf && !S.paused) {
      // Chance of Black & Orange Flag (Front Wing Damage)
      if (R() < 0.55) {
        me.wingDamage = 0.35;
        askRaceModal(
          S,
          'Bandeira Preta e Laranja — Dano na Asa!',
          `${text} Sua asa dianteira foi danificada e o carro perdeu downforce nas curvas.`,
          [
            {
              label: 'Entrar no box para trocar o bico (+5s extra)',
              action: () => {
                startPitStop(S, W, me, me.cp, true);
                return [1, 'Você entrou no box para trocar o bico e restaurar o equilíbrio aerodinâmico.'];
              },
            },
            {
              label: 'Seguir na pista com menos aderência',
              action: () => [0, 'Você segue com a asa danificada — atenção redobrada nas curvas!'],
            },
          ],
        );
      } else {
        askRaceModal(S, 'Toque na pista', `${text} Você perdeu cerca de 4s.`, [
          {
            label: 'Seguir em frente',
            action: () => [0, 'Você segue na corrida, mas o toque abalou a sua confiança.'],
          },
        ]);
      }
    }
  }
}

function handlePenaltyWarning(S: RaceState, type: 'cut' | 'collision'): void {
  if (type === 'cut') {
    S.cornerCutWarnings++;
    if (S.cornerCutWarnings >= 3) {
      S.pl.penaltySec += 5;
      S.cornerCutWarnings = 0;
      raceLog(S, `<b style="color:var(--wr)">PENALIDADE +5s!</b> Múltiplos cortes de curva (limites de pista).`);
      addHighlight(S, 'Você recebe penalidade de +5s por exceder limites de pista');
    } else {
      raceLog(S, `Aviso dos comissários (${S.cornerCutWarnings}/3): limite de pista excedido!`);
    }
  } else {
    S.collisionWarnings++;
    S.errs++;
    S.cont++;
    if (S.collisionWarnings >= 2) {
      S.pl.penaltySec += 5;
      S.collisionWarnings = 0;
      if (S.pl.wingDamage === 0 && R() < 0.45) {
        S.pl.wingDamage = 0.3;
        raceLog(S, '<b style="color:var(--wr)">Asa dianteira danificada no toque!</b>');
      }
      raceLog(S, `<b style="color:var(--wr)">PENALIDADE +5s!</b> Causou colisão evitável.`);
      addHighlight(S, 'Você recebe penalidade de +5s por colisão evitável');
    } else {
      raceLog(S, 'Toque com adversário! Cuidado para evitar penalidade.');
    }
  }
}

/**
 * Triggers periodic strategic / new v2 race events when player completes a lap.
 */
function triggerLapEvent(S: RaceState, W: WeekendState): void {
  const pl = S.pl;
  const c = S.ctl;
  const o = orderedCars(S);
  const i = o.indexOf(pl);
  const ahead = o[i - 1];
  const behind = o[i + 1];
  const m = S.mate;

  const candidates: string[] = [];
  if (S.mode === 'pitwall') {
    if (ahead && ahead.p - pl.p < 0.03 && !ahead.pit && !pl.pit) candidates.push('ov');
    if (behind && !behind.dnf && pl.p - behind.p < 0.018 && !behind.pit) candidates.push('df');
  }
  if (pl.w > 60 && S.laps - pl.p > 6 && !pl.pit) candidates.push('pit');
  if (m && !m.dnf && m.p < pl.p && pl.p - m.p < 0.05) candidates.push('to');

  // New v2 race events!
  if (S.telemetryBlindLaps <= 0 && R() < 0.25) candidates.push('sensor');
  if (S.engineOverheatLaps <= 0 && (c.ag === 2 || c.ba === 2 || S.phys.ersActive) && R() < 0.35) {
    candidates.push('overheat');
  }
  if (!S.raining && !S.localizedRain && W.rain && R() < 0.35) candidates.push('local_rain');

  if (!candidates.length) return;
  const e = pick(candidates);

  if (e === 'ov' && ahead) {
    const ch = clamp(0.35 + (pl.d.a.ultra - 60) / 100 + 0.12 * c.ag - (ahead.d.a.defesa - 60) / 200, 0.15, 0.85);
    askRaceModal(
      S,
      'Ultrapassagem arriscada',
      `${sn(ahead.d)} está logo à frente. Chance estimada: ${Math.round(ch * 100)}%.`,
      [
        {
          label: 'Tentar por fora',
          action: () => {
            if (R() < ch) {
              pl.p = ahead.p + 0.003;
              S.ov++;
              return [1, `Ultrapassagem feita sobre ${sn(ahead.d)}! Você ganhou uma posição.`];
            }
            if (R() < 0.3) {
              pl.p -= 0.06;
              pl.w = Math.min(100, pl.w + 8);
              return [0, 'Toque! Você perdeu cerca de 5s e os pneus sofreram.'];
            }
            pl.p -= 0.025;
            return [0, 'Não deu. Você perdeu ritmo e ficou cerca de 2s mais para trás.'];
          },
        },
        {
          label: 'Esperar uma chance melhor',
          action: () => [1, 'Você segue na cola, sem riscos, esperando outra chance.'],
        },
      ],
    );
  } else if (e === 'pit') {
    askRaceModal(S, 'A equipe chama para o box', 'Os pneus estão no limite. Entrar agora?', [
      ...getPitOptions(S, W),
      {
        label: 'Ficar mais uma volta',
        action: () => [pl.w < 80 ? 1 : 0, `Você segue na pista com pneus em ${Math.round(100 - pl.w)}%.`],
      },
    ]);
  } else if (e === 'to' && m) {
    const G = store.G!;
    askRaceModal(S, 'Ordem da equipe', `A equipe pede para deixar ${sn(m.d)} passar, pois ele tem pneus melhores.`, [
      {
        label: 'Aceitar a ordem',
        action: () => {
          const t = pl.p;
          pl.p = m.p;
          m.p = t + 0.003;
          G.trust = clamp(G.trust + 1, 0, 10);
          return [1, 'Você cedeu a posição e a equipe agradeceu. Confiança +1.'];
        },
      },
      {
        label: 'Recusar',
        action: () => {
          G.trust = clamp(G.trust - 1, 0, 10);
          return [0, 'Você manteve a posição, mas a equipe não gostou. Confiança -1.'];
        },
      },
    ]);
  } else if (e === 'df' && behind) {
    askRaceModal(S, 'Rival na sua traseira', `${sn(behind.d)} está colado em você. Como reage?`, [
      {
        label: 'Defender por dentro',
        action: () => {
          if (R() < 0.3 - pl.d.a.defesa / 400 + 0.1 * c.ag) {
            pl.p -= 0.035;
            behind.p -= 0.035;
            return [0, 'Contato! Os dois perderam cerca de 3s.'];
          }
          behind.p = Math.min(behind.p, pl.p - 0.012);
          return [1, 'Você defendeu a posição.'];
        },
      },
      {
        label: 'Deixar passar e contra-atacar',
        action: () => {
          behind.p = pl.p + 0.003;
          pl.bt = Math.min(100, pl.bt + 20);
          return [1, 'Você deixou passar e recarregou 20% da bateria para contra-atacar.'];
        },
      },
    ]);
  } else if (e === 'sensor') {
    askRaceModal(
      S,
      'Falha de Sensor / Telemetria',
      'Os sensores de desgaste dos pneus pararam de transmitir para o pit wall.',
      [
        {
          label: 'Gerenciar no feeling por 3 voltas (sem ver % dos pneus)',
          action: () => {
            S.telemetryBlindLaps = 3;
            return [1, 'Você segue sem perder tempo, confiando na sua sensibilidade ao volante.'];
          },
        },
        {
          label: 'Resetar sistema no volante (perde ~1s)',
          action: () => {
            pl.p -= 0.013;
            return [1, 'Sistema reiniciado com sucesso. Telemetria 100% restaurada.'];
          },
        },
      ],
    );
  } else if (e === 'overheat') {
    const G = store.G!;
    askRaceModal(
      S,
      'Alerta: Motor Superaquecendo!',
      'As temperaturas da unidade de potência dispararam. O engenheiro recomenda alívio imediato.',
      [
        {
          label: 'Reduzir agressividade e ERS por 3 voltas',
          action: () => {
            S.ctl.ag = 0;
            S.ctl.ba = 0;
            S.phys.ersActive = false;
            S.engineOverheatLaps = 3;
            return [1, 'Você aliviou o ritmo para resfriar o motor com segurança.'];
          },
        },
        {
          label: 'Manter potência máxima (risco de quebra)',
          action: () => {
            const failChance = clamp(0.45 - G.T[G.ti].re / 250, 0.12, 0.4);
            if (R() < failChance) {
              pl.dnf = true;
              addHighlight(S, 'Motor estoura por superaquecimento e você abandona');
              return [0, 'Fumaça na traseira! O motor não aguentou e você abandona a corrida.'];
            }
            S.engineOverheatLaps = 2;
            return [1, 'O motor aguentou no limite! Você não perdeu tempo, mas segue sob alerta.'];
          },
        },
      ],
    );
  } else if (e === 'local_rain') {
    S.localizedRain = true;
    addHighlight(S, 'Chuva localizada molha apenas um setor da pista');
    askRaceModal(
      S,
      'Chuva Localizada no Setor 2',
      'Apenas parte do circuito está molhada! O resto da pista continua seco.',
      [
        {
          label: 'Arriscar e permanecer com pneus slick',
          action: () => [1, 'Você mantém os slicks para ganhar tempo nos trechos secos — cuidado no setor molhado!'],
        },
        {
          label: 'Entrar no box para pneus de chuva',
          action: () => {
            startPitStop(S, W, pl, 'w');
            return [1, 'Você joga seguro com pneus de chuva caso a tempestade aumente.'];
          },
        },
      ],
    );
  }
}

/**
 * Steps 1 discrete 10Hz simulation tick (wear, fuel, temperatures, weather, SC/VSC, overtakes, events).
 */
function stepSimulationTick(S: RaceState, G: CareerState, W: WeekendState): void {
  const c = S.ctl;
  const pl = S.pl;
  S.tick++;

  if (S.flag > 0 && --S.flag === 0) {
    raceLog(S, 'Bandeira verde: corrida liberada.');
  }

  // Safety Car / VSC countdown
  if (S.scMode !== 'none') {
    if (S.scMode === 'sc') {
      S.scCarP += BASE_V * 0.55;
    }
    if (--S.scTicks <= 0) {
      const prev = S.scMode;
      S.scMode = 'none';
      raceLog(S, prev === 'sc' ? 'Safety Car nos boxes! Relargada autorizada!' : 'VSC encerrado: bandeira verde!');
    }
  }

  const lead = Math.floor(Math.max(...S.cars.map((x) => x.p)));

  // Rain start trigger
  if (S.rainLap && !S.raining && !S.dryingTrack && lead >= S.rainLap) {
    S.raining = true;
    S.localizedRain = false;
    S.wetness = 0.85;
    raceLog(S, 'Começou a chover forte!');
    addHighlight(S, 'Começa a chover e muda a corrida');
    askRaceModal(S, 'Chuva na pista', 'Os pneus secos vão sofrer drasticamente. O que fazer?', [
      {
        label: 'Box agora para pneus de chuva',
        action: () => {
          startPitStop(S, W, pl, 'w');
          return [1, 'Você entra para trocar para pneus de chuva e recuperar aderência na pista molhada.'];
        },
      },
      {
        label: 'Ficar na pista',
        action: () => [
          pl.d.a.chuva >= 70 ? 1 : 0,
          'Você segue com pneus secos e vai perder aderência até trocar.',
        ],
      },
    ]);
  }

  // Drying track event when rain ends
  if (S.raining && S.rainEndLap && lead >= S.rainEndLap && !S.dryingTrack) {
    S.raining = false;
    S.dryingTrack = true;
    S.wetness = 0.45;
    raceLog(S, 'A chuva parou! A pista está secando rapidamente.');
    addHighlight(S, 'Chuva para e abre janela para voltar aos pneus slick');
    if (!pl.dnf && pl.wet && !S.paused) {
      askRaceModal(
        S,
        'Pista Secando!',
        'A chuva cessou e já surge um trilho seco. Hora de arriscar voltar para pneus slick?',
        [
          {
            label: 'Box para Macio (arriscado, muito rápido)',
            action: () => {
              startPitStop(S, W, pl, 's');
              return [1, 'Você antecipa a troca para Macios e busca o undercut na pista secando!'];
            },
          },
          {
            label: 'Box para Médio (seguro até o fim)',
            action: () => {
              startPitStop(S, W, pl, 'm');
              return [1, 'Você coloca Médios novos para o stint final no seco.'];
            },
          },
          {
            label: 'Ficar nos pneus de chuva mais um pouco',
            action: () => [1, 'Você espera a pista secar completamente antes de parar.'],
          },
        ],
      );
    }
  }

  // Gradually dry track
  if (S.dryingTrack && S.wetness > 0) {
    S.wetness = Math.max(0, S.wetness - 0.0025);
    if (S.wetness <= 0.05) S.dryingTrack = false;
  }

  const ordered = orderedCars(S).filter((x) => !x.dnf);

  // Per-car simulation update
  S.cars.forEach((cc) => {
    if (cc.dnf) return;
    const d = cc.d;
    const isP = Boolean(d.isP);
    const a = d.a;
    const team = G.T[d.t];
    const inDrivingPlayer = isP && S.mode === 'driving';

    // Bot pit strategy (rain, drying track, wear threshold)
    if (!isP && !cc.pit) {
      if (S.raining && !cc.wet && lead >= S.rainLap + cc.rx) {
        startPitStop(S, W, cc, 'w');
      } else if (S.dryingTrack && S.wetness < 0.25 && cc.wet && S.laps - cc.p > 3) {
        startPitStop(S, W, cc, pick(['s', 'm'] as const));
      } else if (cc.w > cc.th && S.laps - cc.p > 5) {
        startPitStop(S, W, cc, S.raining ? 'w' : pick(['s', 'm', 'm', 'h'] as const));
      }
    }

    // Performance calculation
    const car = team.car + (isP ? W.carB : 0);
    const pr = car * 0.55 + a.ritmo * 0.45 + (isP ? W.mood * 0.6 + W.sp : 0);
    let v = BASE_V * (1 + (pr - 70) * 0.0022);

    // Fuel weight effect: lighter car gets faster (~0.04s/lap)
    v *= 1 + ((100 - cc.fuel) / 100) * 0.032;

    // Wing damage penalty
    if (cc.wingDamage > 0) v *= 1 - cc.wingDamage * 0.075;

    // Tire wear & compound pace
    v *= 1 - Math.pow(cc.w / 100, 2) * 0.1;
    v *= 1 + COMP[cc.cp].pc;

    // Cold/overheated tire pace penalty
    if (cc.tireTemp < 74) v *= 0.965;
    else if (cc.tireTemp > 114) v *= 0.97;

    let wr = 0.14 * (1.25 - a.pneus / 200) * (1.2 - team.su / 250) * COMP[cc.cp].wr;

    // Weather & localized rain effect
    const wetNow = S.raining || (S.localizedRain && isInSector(cc.p, S.track.wetSector[0], S.track.wetSector[1]));
    if (wetNow) {
      v *= cc.wet ? 1 + (a.chuva - 60) / 1500 : 0.8 + a.chuva / 1000;
    } else if (cc.wet && S.wetness < 0.2) {
      v *= 0.91;
      wr *= 1.6;
    }

    // DRS & Slipstream for bots (and player in Pit Wall mode)
    const idxInOrd = ordered.indexOf(cc);
    const aheadCar = idxInOrd > 0 ? ordered[idxInOrd - 1] : null;
    const gapToAheadSec = aheadCar ? (aheadCar.p - cc.p) * 80 : 99;
    const inDrs =
      cc.lap >= 2 &&
      !S.raining &&
      S.flag <= 0 &&
      S.scMode === 'none' &&
      gapToAheadSec > 0 &&
      gapToAheadSec <= 1.0 &&
      S.track.drsZones.some((z) => isInSector(cc.p, z.startU, z.endU));

    if (!inDrivingPlayer) {
      cc.drsOpen = inDrs;
      if (inDrs) v *= 1.032;
      else if (gapToAheadSec < 1.1 && gapToAheadSec > 0) v *= 1.012;
    }

    // Player Pit Wall controls
    if (isP && !inDrivingPlayer) {
      v *= 1 + 0.012 * (c.ag - 1) + 0.008 * (c.ty - 1) - (c.df ? 0.008 : 0);
      v *= 1 + (G.cf - 50) / 6250;
      if (S.raining) v *= 1 + (G.cr - 50) / 2500;
      wr *= [0.65, 1, 1.45][c.ty] * (1 + (c.ag - 1) * 0.12) * W.wk;
      if (c.ba === 2 && cc.bt > 0) v *= 1.015;
      if (c.ba === 0) v *= 0.995;
      cc.bt = clamp(cc.bt + [0.12, -0.03, -0.18][c.ba], 0, 100);
      if (S.engineOverheatLaps > 0) v *= 0.96;
    }

    // Tire wear, fuel & temperature (skip for player in driving mode because carPhysics updates them)
    if (!inDrivingPlayer) {
      cc.w = Math.min(100, cc.w + wr * (30 / S.laps) * S.ab * (1 / WEAR_SCALE));
      cc.fuel = Math.max(0, cc.fuel - (100 / (S.laps * 160)));
      const targetTemp =
        COMP[cc.cp].optTemp + (isP ? (c.ty - 1) * 9 + (c.ag - 1) * 5 : 0) - (wetNow ? 16 : 0);
      cc.tireTemp += (targetTemp - cc.tireTemp) * 0.04;
    }

    // Pit box countdown
    if (cc.pit > 0) {
      v *= 0.25;
      if (--cc.pit === 0) {
        cc.w = 0;
        cc.tireTemp = 62; // Cold tires out of the pits!
        if (isP) {
          const posNow = orderedCars(S).indexOf(cc) + 1;
          raceLog(S, `Saiu dos boxes em P${posNow} com pneus ${COMP[cc.cp].n.toLowerCase()} novos (frios nas primeiras curvas).`);
        }
      }
    }

    // Driving error chance (only in Pit Wall mode for player, or for bots)
    const errRate =
      (isP && !inDrivingPlayer
        ? 0.00025 * [0.5, 1, 2.2][c.ag] * (1.3 - a.consist / 100) * (1.4 - G.cf / 100)
        : !isP
          ? 0.00012
          : 0) *
      (15 / S.laps);

    if (errRate > 0 && R() < errRate) {
      cc.p -= 0.025;
      if (isP) {
        raceLog(S, 'Erro de pilotagem! Você perdeu tempo.');
        addHighlight(S, 'Erro de pilotagem seu, com perda de tempo');
        S.errs++;
      } else {
        addHighlight(S, `${sn(d)} erra e perde tempo`);
      }
      if (R() < 0.18) triggerYellow(S, 'Piloto roda na pista: bandeira amarela.');
    }

    // Mechanical DNF chance (reliability)
    const dnfRate =
      (isP ? 0.000008 * (1 + c.ag * 1.4) : 0.000012) * (1.5 - team.re / 100) * (15 / S.laps);
    if (R() < dnfRate) {
      cc.dnf = true;
      if (isP) {
        raceLog(S, 'Abandono! Problema mecânico no carro.');
        addHighlight(S, 'Seu carro quebra e você abandona');
      } else {
        addHighlight(S, `${sn(d)} abandona com problema mecânico`);
        if (R() < 0.35) triggerSafetyCar(S, W, R() < 0.5 ? 'vsc' : 'sc', 'Carro parado na pista.');
      }
    }

    // Flags & Safety Car speed limits
    if (S.scMode === 'vsc') {
      v *= 0.7;
    } else if (S.scMode === 'sc') {
      // Pack bunches up behind the Safety Car
      const targetP = S.scCarP - (idxInOrd + 1) * 0.008;
      if (cc.p > targetP) v *= 0.42;
      else v *= 0.85;
    } else if (S.flag > 0) {
      v *= 0.75;
    }

    cc.v = v;
    if (cc.p >= S.laps && cc.fin === null) {
      cc.fin = S.tick;
    }
  });

  // Overtaking & crashes between cars (skip player duels while player is driving manually!)
  const o = orderedCars(S).filter((x) => !x.dnf);
  for (let i = 1; i < o.length; i++) {
    const A = o[i - 1];
    const B = o[i];
    if (A.pit > 0 || B.pit > 0 || A.fin !== null || A.p - B.p >= 0.011) continue;
    if (S.mode === 'driving' && (A.d.isP || B.d.isP)) continue;

    if (!S.flag && S.scMode === 'none' && R() < 0.00003 * (1 + (B.d.isP || A.d.isP ? 0.6 * c.ag : 0))) {
      handleCrash(S, W, A, B);
      return;
    }

    const ub =
      B.d.a.ultra *
      (B.d.isP ? (1 + 0.12 * c.ag + (c.ba === 2 && B.bt > 0 ? 0.15 : 0)) * (1 + (G.co - 50) / 300) : 1) *
      (1 + (G.T[B.d.t].ae - 60) / 400);
    const da = A.d.a.defesa * (A.d.isP && c.df ? 1.45 : 1);
    const pc =
      0.012 *
      Math.pow(ub / da, 2.2) *
      clamp(1 + (B.v - A.v) * 2800, 0.3, 3) *
      (1 + (G.T[B.d.t].m - G.T[A.d.t].m) / 150) *
      S.ot;

    if (!S.flag && S.scMode === 'none' && R() < pc) {
      B.p = A.p + 0.002;
      B.targetLane = A.lateralLane > 0 ? -0.5 : 0.5;
      if (B.d.isP) {
        S.ov++;
        raceLog(S, `Você ultrapassou ${sn(A.d)}!`);
      } else if (A.d.isP) {
        raceLog(S, `${sn(B.d)} ultrapassou você.`);
      }
    } else {
      B.p = Math.min(B.p, A.p - 0.01);
    }
  }

  // Leader change highlight
  const L0 = orderedCars(S)[0];
  if (S.lead && S.lead !== L0 && S.tick > 300 && !L0.dnf) {
    addHighlight(S, `${sn(L0.d)} assume a liderança`);
  }
  S.lead = L0;

  // Check race end
  if (pl.dnf || pl.fin !== null) {
    S.done = true;
    callbacks.onFinish();
    return;
  }

  // Lap completion events & status timers
  if (pl.lap > S.ll) {
    S.ll = pl.lap;
    if (S.telemetryBlindLaps > 0) {
      S.telemetryBlindLaps--;
      if (S.telemetryBlindLaps === 0) raceLog(S, 'Sensores de telemetria restabelecidos!');
    }
    if (S.engineOverheatLaps > 0) {
      S.engineOverheatLaps--;
      if (S.engineOverheatLaps === 0) raceLog(S, 'Temperaturas do motor voltaram ao normal.');
    }
    if (pl.lap >= 1 && pl.lap < S.laps - 2 && S.tick - S.lastEv > 260 && R() < 0.52) {
      triggerLapEvent(S, W);
    }
  }
}

/**
 * Advances continuous 60 FPS motion for all cars and steps the 10Hz sim accumulator.
 */
export function stepRaceFrame(S: RaceState, G: CareerState, W: WeekendState, dt: number): void {
  if (S.paused || S.done) return;

  const clampedDt = Math.min(dt, 0.05);
  const simMult = S.mode === 'driving' ? 1 : S.speed;

  // 1. Advance continuous positions smoothly at 60 FPS
  for (const c of S.cars) {
    if (c.dnf) continue;
    if (c.d.isP && S.mode === 'driving') continue; // Player handled by Top-Down physics

    // Corner speed modulation for realistic bot visual movement in Top-Down view
    const sampleNow = sampleTrack(S.track, c.p);
    const cornerMod = 1 - clamp(Math.abs(sampleNow.curvature) * 18, 0, 0.28);
    const dp = c.v * 10 * clampedDt * simMult * (S.mode === 'driving' ? cornerMod : 1);
    c.p += dp;
    c.lap = Math.floor(c.p);
    if (c.p >= S.laps && c.fin === null) {
      c.fin = S.tick;
    }

    // Smooth lane changes for overtaking/pit entry
    if (c.pit > 0) {
      c.targetLane = 1.6;
    } else if (Math.abs(c.targetLane) > 1) {
      c.targetLane = 0;
    } else if (R() < 0.004) {
      c.targetLane = clamp(rnd(-0.6, 0.6), -0.65, 0.65);
    }
    c.lateralLane = lerp(c.lateralLane, c.targetLane, clamp(clampedDt * 2.2, 0, 1));

    const latOffset =
      c.pit > 0
        ? S.track.trackWidth * 0.85
        : c.lateralLane * (S.track.trackWidth * 0.34);
    const pos = sampleTrack(S.track, c.p, latOffset);
    c.wx = pos.x;
    c.wy = pos.y;
    c.wAngle = pos.angle;
    c.wSteer = clamp(pos.curvature * 32, -0.35, 0.35);
    c.wSpeed = c.v * 10 * S.track.totalLength * cornerMod;
  }

  // 2. Step Player Top-Down physics when in Driving Mode
  if (S.mode === 'driving' && !S.pl.dnf) {
    const prevOrderIdx = orderedCars(S).indexOf(S.pl);

    stepPlayerPhysics(
      S,
      G,
      clampedDt,
      () => {
        // Trigger scheduled pit stop when crossing pit lane entry
        const comp = S.pitRequestedCompound || S.pl.cp;
        startPitStop(S, W, S.pl, comp, S.pl.wingDamage > 0);
        raceLog(S, `Entrou no pit lane! Trocando para pneus ${COMP[comp].n.toLowerCase()}.`);
      },
      (type) => handlePenaltyWarning(S, type),
    );

    const newOrderIdx = orderedCars(S).indexOf(S.pl);
    if (newOrderIdx < prevOrderIdx && S.pl.p > 0.08) {
      S.ov++;
    }
    if (S.pl.p >= S.laps && S.pl.fin === null) {
      S.pl.fin = S.tick;
    }
  }

  // 3. Fixed-timestep 10Hz simulation accumulator
  S.simAccum += clampedDt * simMult;
  let safetySteps = 0;
  while (S.simAccum >= 0.1 && !S.paused && !S.done && safetySteps < 10) {
    S.simAccum -= 0.1;
    stepSimulationTick(S, G, W);
    safetySteps++;
  }
}
