import { CN } from '../data/constants';
import { store } from '../state/store';
import type { Category } from '../state/types';
import { rowHtml, teamSwatch } from '../utils/format';

export const $ = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector<T>(s);

export function setAppHtml(html: string): void {
  const el = $('#app');
  if (el) el.innerHTML = html;
}

export function headerHtml(): string {
  const G = store.G;
  return `<header>
    <h1>PIT WALL <span class="version-pill">v2</span></h1>
    <span class="mu">${G ? `${CN(G.cat)} • Temporada ${G.s}` : 'Simulador de F1 & Pilotagem Top-Down'}</span>
  </header>`;
}

export function standingsHtml(): string {
  const G = store.G;
  if (!G) return '';
  const c = G.vc || G.cat;
  const { T, D } = G.C[c];
  const my = c === G.cat;
  const dr = [...D].sort((a, b) => b.pts - a.pts);
  const ix = dr.indexOf(G.P);
  const tm = T.map((t) => ({
    t,
    p: D.filter((d) => d.t === t.i).reduce((s, d) => s + d.pts, 0),
  })).sort((a, b) => b.p - a.p);

  return `<div class="card">
    <h3>Classificação</h3>
    <div style="margin-bottom:8px">
      ${(['F2', 'F1'] as Category[])
        .map(
          (k) =>
            `<button class="b ${k === c ? 'on' : ''}" data-vc="${k}">${CN(k)}${k === G.cat ? ' (você)' : ''}</button>`,
        )
        .join('')}
    </div>
    <div class="g2">
      <div>
        <b>Pilotos</b>
        <table>
          ${dr.slice(0, 10).map((d, i) => rowHtml(i + 1, d, d.pts, T)).join('')}
          ${my && ix >= 10 ? rowHtml(ix + 1, G.P, G.P.pts, T) : ''}
        </table>
      </div>
      <div>
        <b>Equipes</b>
        <table>
          ${tm
            .map(
              (x, i) =>
                `<tr class="${my && x.t.i === G.ti ? 'me' : ''}"><td>${i + 1}</td><td>${teamSwatch(x.t)}${x.t.n}</td><td>${x.p}</td></tr>`,
            )
            .join('')}
        </table>
      </div>
    </div>
  </div>`;
}

export function bindStandingsButtons(): void {
  document.querySelectorAll<HTMLButtonElement>('[data-vc]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const G = store.G;
      if (!G) return;
      G.vc = btn.dataset.vc as Category;
      G.rr();
    });
  });
}

export function showFeedback(
  title: string,
  ok: boolean | number,
  text: string,
  fx: string[],
  next: () => void,
): void {
  const G = store.G;
  store.FB = [title, ok, text, fx, next];
  store.NX = next;
  if (G) G.rr = () => showFeedback(title, ok, text, fx, next);

  setAppHtml(
    headerHtml() +
      `<div class="card">
        <h3>${title}</h3>
        <p><b style="color:var(--${ok ? 'ac' : 'wr'})">${ok ? 'Deu certo.' : 'Não deu certo.'}</b> ${text}</p>
        ${fx.map((x) => `<div class="mu">${x}</div>`).join('')}
        <p><button class="b pri" id="fb-next">Continuar</button></p>
      </div>` +
      standingsHtml(),
  );

  $('#fb-next')?.addEventListener('click', () => next());
  bindStandingsButtons();
}
