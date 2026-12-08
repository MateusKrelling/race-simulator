import type { Category, HelmetConfig, TeamLivery } from '../state/types';

export interface TeamBlueprint {
  name: string;
  livery: TeamLivery;
}

/**
 * Distinct team liveries for Apex Acesso (F2) and Apex Pro (F1).
 * Car livery is bound to the team so changing teams visibly changes the car!
 */
export const TEAM_DATA: Record<Category, TeamBlueprint[]> = {
  F2: [
    {
      name: 'Vortex Racing',
      livery: { primary: '#d91e2a', secondary: '#1a1d24', numberColor: '#ffffff', haloColor: '#1a1d24' },
    },
    {
      name: 'Nordlicht',
      livery: { primary: '#1d4ed8', secondary: '#38bdf8', numberColor: '#ffffff', haloColor: '#0f172a' },
    },
    {
      name: 'Costa Azul',
      livery: { primary: '#0284c7', secondary: '#fde047', numberColor: '#ffffff', haloColor: '#0369a1' },
    },
    {
      name: 'Kestrel GP',
      livery: { primary: '#ea580c', secondary: '#18181b', numberColor: '#ffffff', haloColor: '#18181b' },
    },
    {
      name: 'Ferro Verde',
      livery: { primary: '#047857', secondary: '#a7f3d0', numberColor: '#ffffff', haloColor: '#064e3b' },
    },
    {
      name: 'Albatross',
      livery: { primary: '#f1f5f9', secondary: '#e11d48', numberColor: '#0f172a', haloColor: '#1e293b' },
    },
    {
      name: 'Sol Nascente',
      livery: { primary: '#eab308', secondary: '#1c1917', numberColor: '#1c1917', haloColor: '#1c1917' },
    },
    {
      name: 'Tundra',
      livery: { primary: '#334155', secondary: '#22d3ee', numberColor: '#f8fafc', haloColor: '#0f172a' },
    },
    {
      name: 'Meridian',
      livery: { primary: '#7c3aed', secondary: '#f472b6', numberColor: '#ffffff', haloColor: '#2e1065' },
    },
    {
      name: 'Cobalt',
      livery: { primary: '#1e3a8a', secondary: '#f97316', numberColor: '#ffffff', haloColor: '#172554' },
    },
    {
      name: 'Praça Velha',
      livery: { primary: '#991b1b', secondary: '#fbbf24', numberColor: '#fef3c7', haloColor: '#450a0a' },
    },
  ],
  F1: [
    {
      name: 'Aurora Motorsport',
      livery: { primary: '#1e293b', secondary: '#dc2626', numberColor: '#facc15', haloColor: '#0f172a' },
    },
    {
      name: 'Valkyr',
      livery: { primary: '#dc2626', secondary: '#111827', numberColor: '#ffffff', haloColor: '#111827' },
    },
    {
      name: 'Helix GP',
      livery: { primary: '#ff6b00', secondary: '#18181b', numberColor: '#ffffff', haloColor: '#18181b' },
    },
    {
      name: 'Tramontana',
      livery: { primary: '#0f766e', secondary: '#2dd4bf', numberColor: '#ffffff', haloColor: '#134e4a' },
    },
    {
      name: 'Crescent',
      livery: { primary: '#e2e8f0', secondary: '#06b6d4', numberColor: '#0f172a', haloColor: '#0f172a' },
    },
    {
      name: 'Onyx Racing',
      livery: { primary: '#18181b', secondary: '#22c55e', numberColor: '#22c55e', haloColor: '#22c55e' },
    },
    {
      name: 'Brasa',
      livery: { primary: '#b91c1c', secondary: '#facc15', numberColor: '#ffffff', haloColor: '#450a0a' },
    },
    {
      name: 'Pacífico',
      livery: { primary: '#2563eb', secondary: '#ec4899', numberColor: '#ffffff', haloColor: '#1e3a8a' },
    },
    {
      name: 'Lumen',
      livery: { primary: '#f8fafc', secondary: '#1d4ed8', numberColor: '#1d4ed8', haloColor: '#1e293b' },
    },
    {
      name: 'Granite',
      livery: { primary: '#475569', secondary: '#f97316', numberColor: '#ffffff', haloColor: '#1e293b' },
    },
    {
      name: 'Tidal',
      livery: { primary: '#0369a1', secondary: '#38bdf8', numberColor: '#ffffff', haloColor: '#0c4a6e' },
    },
  ],
};

export function generateBotHelmet(seed: number, livery: TeamLivery): HelmetConfig {
  const patterns: HelmetConfig['pattern'][] = ['classic', 'wings', 'geometric', 'gradient', 'minimal'];
  const visors: HelmetConfig['visor'][] = ['smoke', 'blue', 'gold', 'red'];
  const baseChoices = [livery.primary, livery.secondary, '#f8fafc', '#18181b', '#facc15'];
  return {
    baseColor: baseChoices[seed % baseChoices.length],
    secondaryColor: baseChoices[(seed + 2) % baseChoices.length],
    pattern: patterns[seed % patterns.length],
    visor: visors[(seed * 3) % visors.length],
  };
}
