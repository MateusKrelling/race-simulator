import { AT, FL } from '../data/constants';
import type { Driver, DriverAttributes, Team } from '../state/types';

export function ovr(a: DriverAttributes): number {
  return Math.min(99, Math.round(AT.reduce((s, [k, , w]) => s + a[k] * w, 0)));
}

export function flag(cc: string): string {
  return `<svg width="18" height="12" viewBox="0 0 18 12" style="vertical-align:-2px;border-radius:2px;outline:1px solid rgba(128,128,128,.45)">${FL[cc] || ''}</svg>`;
}

export function sn(d: Driver): string {
  const p = d.name.split(' ');
  return `${flag(d.cc)} ${p[0][0]}. ${p.slice(1).join(' ')} <span class="mu">#${d.num}</span>`;
}

export function snPlain(d: Driver): string {
  const p = d.name.split(' ');
  return `${p[0][0]}. ${p.slice(1).join(' ')} #${d.num}`;
}

export function teamSwatch(t: Team): string {
  return `<span class="team-dot" style="background:${t.livery.primary};border-color:${t.livery.secondary}"></span>`;
}

export function rowHtml(i: number, d: Driver, x: string | number, T: Team[]): string {
  const team = T[d.t];
  return `<tr class="${d.isP ? 'me' : ''}"><td>${i}</td><td>${sn(d)}</td><td class="mu">${team ? teamSwatch(team) + team.n : ''}</td><td>${x}</td></tr>`;
}
