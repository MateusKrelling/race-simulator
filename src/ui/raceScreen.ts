import { COMP, SEG } from '../data/constants';
import { CAL } from '../data/tracks';
import { keys } from '../physics/carPhysics';
import { renderRaceCanvas } from '../render/raceRenderer';
import {
  answerRaceModal,
  callPitModal,
  closeRaceModal,
  createRaceState,
  orderedCars,
  setRaceCallbacks,
  setRaceControl,
  stepRaceFrame,
  toggleRaceMode,
} from '../sim/raceSim';
import { store } from '../state/store';
import type { CompoundKey, RaceControls, RaceState } from '../state/types';
import { sn, teamSwatch } from '../utils/format';
import { showPostRaceScreen } from './seasonScreen';
import { $, headerHtml, setAppHtml } from './shared';

let keyDownHandler: ((e: KeyboardEvent) => void) | null = null;
let keyUpHandler: ((e: KeyboardEvent) => void) | null = null;
let lastUiRender = 0;

export function cleanupRaceLoop(): void {
  const S = store.S;
  if (S && S.rafId !== null) {
    cancelAnimationFrame(S.rafId);
    S.rafId = null;
  }
  if (keyDownHandler) {
    window.removeEventListener('keydown', keyDownHandler);
    keyDownHandler = null;
  }
  if (keyUpHandler) {
    window.removeEventListener('keyup', keyUpHandler);
    keyUpHandler = null;
  }
  keys.up = false;
  keys.down = false;
  keys.left = false;
  keys.right = false;
  keys.ers = false;
}

function renderStrategyControls(S: RaceState): void {
  const ctlEl = $('#ctl');
  if (!ctlEl) return;

  if (S.mode === 'driving') {
    ctlEl.innerHTML = `
      <h3 style="margin-top:0">Modo Pilotagem Top-Down</h3>
      <div class="controls-banner">
        <span><span class="kbd">W</span>/<span class="kbd">S</span> Acelerar / Frear</span>
        <span><span class="kbd">A</span>/<span class="kbd">D</span> Esterçar</span>
        <span><span class="kbd">Espaço</span> Bateria (ERS)</span>
        <span><span class="kbd">P</span> Solicitar Box</span>
        <span><span class="kbd">Tab</span> Voltar ao Pit Wall</span>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <button class="b ${S.phys.ersActive ? 'on' : ''}" id="btn-ers-toggle">⚡ ERS ${S.phys.ersActive ? 'ATIVO' : 'OFF'} (${Math.round(S.pl.bt)}%)</button>
        <button class="b pri" id="btn-pit-now">${S.pitRequested ? '✓ Box Agendado (Mudar)' : '🔧 Box agora (P)'}</button>
      </div>
    `;
    $('#btn-ers-toggle')?.addEventListener('click', () => {
      if (S.pl.bt > 1) S.phys.ersActive = !S.phys.ersActive;
      renderStrategyControls(S);
    });
    $('#btn-pit-now')?.addEventListener('click', () => {
      if (store.W) callPitModal(S, store.W);
    });
    return;
  }

  ctlEl.innerHTML =
    SEG.map(
      ([k, l, o]) =>
        `<div style="margin-bottom:4px"><span class="mu">${l}</span><br />${o
          .map(
            (t, i) =>
              `<button class="b ${S.ctl[k] === i ? 'on' : ''}" data-ctl-k="${k}" data-ctl-v="${i}">${t}</button>`,
          )
          .join('')}</div>`,
    ).join('') +
    `<div style="margin-top:6px"><button class="b pri" id="btn-pit-now">🔧 Box agora (P)</button></div>`;

  ctlEl.querySelectorAll<HTMLButtonElement>('[data-ctl-k]').forEach((btn) => {
    btn.addEventListener('click', () => {
      setRaceControl(S, btn.dataset.ctlK as keyof RaceControls, Number(btn.dataset.ctlV));
      renderStrategyControls(S);
    });
  });

  $('#btn-pit-now')?.addEventListener('click', () => {
    if (store.W) callPitModal(S, store.W);
  });
}

function renderToolbar(S: RaceState): void {
  const driveBtn = $('#btn-toggle-drive');
  if (driveBtn) {
    driveBtn.className = `b drive-btn ${S.mode === 'driving' ? 'active' : ''}`;
    driveBtn.textContent =
      S.mode === 'driving' ? '🏁 Voltar ao Pit Wall (Tab)' : '🏎️ Assumir Volante — Top-Down (Tab)';
  }
  document.querySelectorAll<HTMLButtonElement>('[data-spd]').forEach((btn) => {
    const v = Number(btn.dataset.spd);
    btn.classList.toggle('on', S.speed === v);
    btn.disabled = S.mode === 'driving' && v !== 1;
  });
}

function renderModal(S: RaceState): void {
  const modal = $('#modal');
  if (!modal) return;

  if (!S.activeModal) {
    modal.className = '';
    modal.innerHTML = '';
    return;
  }

  modal.className = 'on';
  if (S.activeModal.result) {
    const [ok, chosenLabel, msg] = S.activeModal.result;
    modal.innerHTML = `<div class="card">
      <h3>${chosenLabel}</h3>
      <p><b style="color:var(--${ok ? 'ac' : 'wr'})">${ok ? 'Deu certo.' : 'Não deu certo.'}</b> ${msg}</p>
      <button class="b pri" id="race-modal-close">Continuar</button>
    </div>`;
    $('#race-modal-close')?.addEventListener('click', () => closeRaceModal(S));
  } else {
    modal.innerHTML = `<div class="card">
      <h3>${S.activeModal.title}</h3>
      <p>${S.activeModal.text}</p>
      ${S.activeModal.options
        .map(
          (o, i) =>
            `<button class="b" style="display:block;width:100%" data-rm-opt="${i}">${o.label}</button>`,
        )
        .join('')}
    </div>`;
    modal.querySelectorAll<HTMLButtonElement>('[data-rm-opt]').forEach((btn) => {
      btn.addEventListener('click', () => answerRaceModal(S, Number(btn.dataset.rmOpt)));
    });
  }
}

function renderHudAndTiming(S: RaceState): void {
  const G = store.G;
  if (!G) return;

  const o = orderedCars(S);
  const pl = S.pl;
  const i = o.indexOf(pl);
  const a = o[i - 1];
  const b = o[i + 1];
  const gap = (x: (typeof o)[number], y: (typeof o)[number]) => `${((x.p - y.p) * 80).toFixed(1)}s`;

  const hudEl = $('#hud');
  if (hudEl) {
    const wearText =
      S.telemetryBlindLaps > 0
        ? `<b style="color:var(--wr)">??% (sensor offline: ${S.telemetryBlindLaps}v)</b>`
        : `${Math.round(100 - pl.w)}%`;
    const weatherText = S.raining
      ? 'Chovendo forte'
      : S.localizedRain
        ? 'Chuva localizada (Setor 2)'
        : S.dryingTrack
          ? `Pista secando (${Math.round(S.wetness * 100)}% úmida)`
          : 'Seco';

    const alerts: string[] = [];
    if (S.scMode === 'sc') alerts.push('<b style="color:var(--wr)">Safety Car na pista</b>');
    else if (S.scMode === 'vsc') alerts.push('<b style="color:var(--wr)">Virtual Safety Car (VSC)</b>');
    else if (S.flag > 0) alerts.push('<b style="color:var(--wr)">Bandeira amarela</b>');
    if (pl.pit > 0) alerts.push('<b>Nos boxes</b>');
    if (pl.wingDamage > 0) alerts.push('<b style="color:var(--danger)">Asa dianteira danificada</b>');
    if (pl.penaltySec > 0) alerts.push(`<b style="color:var(--danger)">Penalidade: +${pl.penaltySec}s</b>`);
    if (S.engineOverheatLaps > 0) alerts.push('<b style="color:var(--danger)">Motor superaquecendo</b>');

    hudEl.innerHTML = `
      <b>Volta ${Math.min(S.laps, Math.max(0, Math.floor(pl.p)) + 1)} de ${S.laps} — P${i + 1}</b>
      <br />Pneus: <span class="comp-dot" style="background:${COMP[pl.cp].color}"></span>${COMP[pl.cp].n}, ${wearText} (${Math.round(pl.tireTemp)}°C)
      • Bateria: <b>${Math.round(pl.bt)}%</b> • Combustível: ${Math.round(pl.fuel)}%
      <br />Clima: ${weatherText} • Carro: ${S.cr}º de ${G.T.length} equipes
      ${alerts.length ? `<br />${alerts.join(' • ')}` : ''}
      <br />À frente: ${a ? `${gap(a, pl)} ${sn(a.d)}` : '<b>você lidera</b>'}
      <br />Atrás: ${b && !b.dnf ? `${gap(pl, b)} ${sn(b.d)}` : '-'}
    `;
  }

  const twEl = $('#tw');
  if (twEl) {
    const L = o[0];
    const row = (c: (typeof o)[number], j: number) => {
      const team = G.T[c.d.t];
      return `<tr class="${c === pl ? 'me' : ''}">
        <td>${j + 1}</td>
        <td>${team ? teamSwatch(team) : ''}${sn(c.d)}</td>
        <td><span class="comp-dot" style="background:${COMP[c.cp].color}" title="${COMP[c.cp].n}"></span></td>
        <td>${c.dnf ? 'DNF' : j ? `+${((L.p - c.p) * 80).toFixed(1)}s` : 'líder'}</td>
      </tr>`;
    };
    twEl.innerHTML = `<table>${o.slice(0, 8).map(row).join('')}${i >= 8 ? row(pl, i) : ''}</table>`;
  }

  const ersBtn = $('#btn-ers-toggle');
  if (ersBtn && S.mode === 'driving') {
    ersBtn.classList.toggle('on', S.phys.ersActive);
    ersBtn.textContent = `⚡ ERS ${S.phys.ersActive ? 'ATIVO' : 'OFF'} (${Math.round(S.pl.bt)}%)`;
  }

  const lgEl = $('#lg');
  if (lgEl && S.ln !== S.log.length) {
    S.ln = S.log.length;
    lgEl.innerHTML = S.log.map((m) => `<div>${m}</div>`).join('');
  }
}

export function startRaceScreen(startCompound: CompoundKey): void {
  const G = store.G;
  const W = store.W;
  if (!G || !W) return;

  cleanupRaceLoop();
  const S = createRaceState(G, W, startCompound);
  const gp = CAL[G.cat][G.race];

  setRaceCallbacks({
    onFinish: () => {
      cleanupRaceLoop();
      const modal = $('#modal');
      if (modal) {
        modal.className = '';
        modal.innerHTML = '';
      }
      showPostRaceScreen();
    },
    onModalChange: () => {
      renderModal(S);
      renderStrategyControls(S);
      renderHudAndTiming(S);
    },
    onUiUpdate: () => {
      renderToolbar(S);
      renderStrategyControls(S);
      renderHudAndTiming(S);
    },
  });

  setAppHtml(
    headerHtml() +
      `<h2>GP ${gp[0]} — Corrida (${S.laps} voltas)</h2>
      <div class="race-toolbar">
        <button class="b drive-btn" id="btn-toggle-drive">🏎️ Assumir Volante — Top-Down (Tab)</button>
        <div>
          <span class="mu">Velocidade:</span>
          ${[1, 2, 4, 8].map((v) => `<button class="b ${S.speed === v ? 'on' : ''}" data-spd="${v}">${v}x</button>`).join('')}
        </div>
      </div>
      <div class="race-grid">
        <div>
          <canvas id="cv" width="760" height="480"></canvas>
          <div id="hud" class="card"></div>
        </div>
        <div>
          <div class="card" id="ctl"></div>
          <div class="card" id="tw"></div>
          <div class="card">
            <h3>Histórico do piloto</h3>
            <div id="lg" style="max-height:240px;overflow:auto;font-size:0.92rem"></div>
          </div>
        </div>
      </div>`,
  );

  // Bind toolbar buttons
  $('#btn-toggle-drive')?.addEventListener('click', (e) => {
    (e.currentTarget as HTMLElement | null)?.blur();
    toggleRaceMode(S);
  });

  document.querySelectorAll<HTMLButtonElement>('[data-spd]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (S.mode === 'driving') return;
      S.speed = Number(btn.dataset.spd);
      renderToolbar(S);
    });
  });

  // Keyboard controls for Driving Mode & shortcuts
  keyDownHandler = (e: KeyboardEvent) => {
    if (S.done) return;
    const code = e.code;

    if (code === 'Tab') {
      e.preventDefault();
      if (!S.paused) toggleRaceMode(S);
      return;
    }

    if (code === 'KeyP') {
      if (!S.paused) {
        e.preventDefault();
        callPitModal(S, W);
      }
      return;
    }

    if (S.mode === 'driving') {
      if (code === 'KeyW' || code === 'ArrowUp') {
        e.preventDefault();
        keys.up = true;
      } else if (code === 'KeyS' || code === 'ArrowDown') {
        e.preventDefault();
        keys.down = true;
      } else if (code === 'KeyA' || code === 'ArrowLeft') {
        e.preventDefault();
        keys.left = true;
      } else if (code === 'KeyD' || code === 'ArrowRight') {
        e.preventDefault();
        keys.right = true;
      } else if (code === 'Space') {
        e.preventDefault();
        if (!e.repeat && S.pl.bt > 1) {
          S.phys.ersActive = !S.phys.ersActive;
          renderStrategyControls(S);
        }
        keys.ers = true;
      }
    }
  };

  keyUpHandler = (e: KeyboardEvent) => {
    const code = e.code;
    if (code === 'KeyW' || code === 'ArrowUp') keys.up = false;
    else if (code === 'KeyS' || code === 'ArrowDown') keys.down = false;
    else if (code === 'KeyA' || code === 'ArrowLeft') keys.left = false;
    else if (code === 'KeyD' || code === 'ArrowRight') keys.right = false;
    else if (code === 'Space') {
      if (S.mode === 'driving') e.preventDefault();
      keys.ers = false;
    }
  };

  window.addEventListener('keydown', keyDownHandler);
  window.addEventListener('keyup', keyUpHandler);

  renderToolbar(S);
  renderStrategyControls(S);
  renderHudAndTiming(S);

  // 60 FPS requestAnimationFrame loop
  const canvas = $('#cv') as HTMLCanvasElement | null;
  S.lastFrameTime = performance.now();
  lastUiRender = S.lastFrameTime;

  const frame = (now: number) => {
    if (S.done) return;
    const dt = Math.min(0.05, Math.max(0.001, (now - S.lastFrameTime) / 1000));
    S.lastFrameTime = now;

    stepRaceFrame(S, G, W, dt);
    if (S.done) return;

    if (canvas) {
      renderRaceCanvas(canvas, S, G, dt, now);
    }

    // Update DOM HUD & timing tower at ~10Hz to keep 60 FPS silky smooth
    if (now - lastUiRender >= 100) {
      lastUiRender = now;
      renderHudAndTiming(S);
    }

    S.rafId = requestAnimationFrame(frame);
  };

  S.rafId = requestAnimationFrame(frame);
}
