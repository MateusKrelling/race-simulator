import type { CareerState, ContractOffer, RaceState, WeekendState } from './types';

export const store: {
  G: CareerState | null;
  W: WeekendState | null;
  S: RaceState | null;
  OF: ContractOffer[];
  FB: [string, boolean | number, string, string[], () => void] | null;
  NX: (() => void) | null;
} = {
  G: null,
  W: null,
  S: null,
  OF: [],
  FB: null,
  NX: null,
};
