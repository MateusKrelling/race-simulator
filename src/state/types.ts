export type Category = 'F2' | 'F1';
export type DriverStyle = 'agressivo' | 'consistente' | 'tecnico';
export type CompoundKey = 's' | 'm' | 'h' | 'w';
export type CarPartKey = 'm' | 'ae' | 'su' | 're';
export type AttrKey = 'ritmo' | 'ultra' | 'defesa' | 'pneus' | 'quali' | 'chuva' | 'consist';

export type HelmetPattern = 'classic' | 'wings' | 'geometric' | 'gradient' | 'minimal';
export type VisorStyle = 'smoke' | 'blue' | 'gold' | 'red' | 'clear';
export type HairStyle = 'short' | 'fade' | 'curly' | 'long' | 'buzz' | 'beard_short' | 'beard_full';

export interface HelmetConfig {
  baseColor: string;
  secondaryColor: string;
  pattern: HelmetPattern;
  visor: VisorStyle;
}

export interface PilotAppearance {
  skinTone: string;
  hairColor: string;
  hairStyle: HairStyle;
  helmet: HelmetConfig;
}

export interface TeamLivery {
  primary: string;
  secondary: string;
  numberColor: string;
  haloColor: string;
}

export interface Team {
  i: number;
  n: string;
  m: number;
  ae: number;
  su: number;
  re: number;
  car: number;
  s0: Record<CarPartKey, number>;
  livery: TeamLivery;
}

export type DriverAttributes = Record<AttrKey, number>;

export interface Driver {
  name: string;
  num: number;
  cc: string;
  a: DriverAttributes;
  t: number;
  pts: number;
  age?: number;
  sty?: DriverStyle;
  isP?: boolean;
  appearance?: PilotAppearance;
  helmet?: HelmetConfig;
}

export interface CategoryData {
  T: Team[];
  D: Driver[];
}

export interface LastRaceSummary {
  pos: number;
  dnf: boolean;
  grid: number;
  errs: number;
  cont: number;
  win: boolean;
}

export interface BoardUltimatum {
  targetPos: number;
  racesLeft: number;
  active: boolean;
}

export interface MidSeasonOffer {
  cat: Category;
  teamName: string;
  teamIndex: number;
  carLevel: number;
  rank: number;
}

export interface RegulationWeights {
  m: number;
  ae: number;
  su: number;
  description: string;
}

export interface CareerState {
  cat: Category;
  s: number; // season number
  race: number; // current race index
  tr: number; // last trained race index
  preSeasonDone: boolean;
  trust: number; // 0..10
  fame: number; // 0..100
  focus: CarPartKey;
  tt: [string, Category, number][]; // titles
  cf: number; // general confidence 0..100
  cr: number; // rain confidence 0..100
  co: number; // overtake confidence 0..100
  ti: number; // team index
  tn?: string; // team name
  num: number;
  P: Driver;
  us: Set<string>;
  C: Record<Category, CategoryData>;
  T: Team[];
  D: Driver[];
  vc: Category; // viewing standings category
  oc: number; // other category simulated race count
  last?: LastRaceSummary;
  reg: RegulationWeights;
  ultimatum: BoardUltimatum | null;
  midOffer: MidSeasonOffer | null;
  rr: () => void;
}

export interface EventOutcomeEffects {
  m?: number; // mood
  t?: number; // trust
  f?: number; // fame
  cf?: number; // confidence
  co?: number; // overtake confidence
  c?: number; // weekend car bonus
  a?: [AttrKey, number];
}

export type WeekendEventOption = [string, () => [number, string, EventOutcomeEffects]];
export type WeekendEvent = [string, string, WeekendEventOption[], (() => boolean)?];

export type PressOption = [string, number, number, string, number];
export type PressQuestion = [string, PressOption[]];

export interface WeekendState {
  st: number; // 0: FP, 1: press, 2: team, 3: quali, 4: grid
  mood: number;
  carB: number;
  pitB: number;
  wk: number;
  sp: number;
  rain: boolean;
  ev: WeekendEvent | null;
  evd?: boolean;
  q?: PressQuestion;
  qm?: string;
  grid: Driver[];
}

export type SafetyCarMode = 'none' | 'vsc' | 'sc';
export type RaceMode = 'pitwall' | 'driving';

export interface RaceControls {
  ag: number; // 0 cautious, 1 normal, 2 aggressive
  df: number; // 0 normal, 1 defend
  ty: number; // 0 save, 1 normal, 2 attack
  ba: number; // 0 recharge, 1 normal, 2 deploy
}

export interface CarPhysicsState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number; // heading in radians
  speed: number; // world units / s
  steerAngle: number; // front wheel visual & physics steer angle in radians
  angularVel: number;
  drsActive: boolean;
  ersActive: boolean;
  slipstream: number; // 0..1
  offTrack: boolean;
  onCurb: boolean;
  surface: 'asphalt' | 'curb' | 'grass' | 'gravel';
  braking: boolean;
  lockingUp: boolean;
  gear: number;
  rpm: number; // 0..1
  lateralOffset: number; // signed distance from track centerline
  lastSplineIdx: number;
  awaitingInput: boolean; // auto-follows track until player presses WASD/Arrows
}

export interface RaceCar {
  d: Driver;
  p: number; // continuous lap progress (e.g. 2.45 = lap 3, 45% through)
  v: number; // sim velocity in laps per sim-tick (legacy 10Hz equivalent)
  w: number; // tire wear 0..100
  wet: boolean;
  cp: CompoundKey;
  bt: number; // battery 0..100
  pit: number; // remaining pit ticks
  pitTarget?: CompoundKey;
  dnf: boolean;
  fin: number | null;
  th: number; // bot pit wear threshold
  rx: number; // bot rain reaction laps
  stops: number;
  lap: number;
  // v2 realistic simulation fields
  fuel: number; // 0..100 (% remaining)
  tireTemp: number; // °C (optimal ~90-105°C)
  brakeTemp: number; // °C (optimal ~300-650°C)
  wingDamage: number; // 0..1 (0 = intact, 0.35 = damaged front wing)
  engineTemp: number; // °C (normal ~95-108, overheat >118)
  penaltySec: number; // accumulated time penalty in seconds
  drsOpen: boolean;
  lateralLane: number; // bot visual lateral offset (-1..1 fraction of half-width)
  targetLane: number;
  // world coordinates updated every frame for rendering & collision
  wx: number;
  wy: number;
  wAngle: number;
  wSteer: number;
  wSpeed: number;
  strategyStops: number; // 1 or 2 stop bot preference
}

export interface TrackPoint {
  x: number;
  y: number;
  tx: number; // unit tangent x
  ty: number; // unit tangent y
  nx: number; // unit normal x (right-hand)
  ny: number; // unit normal y
  curvature: number; // signed curvature for curbs & AI corner speed
  s: number; // cumulative arc length
  u: number; // normalized [0..1)
}

export interface DrsZone {
  startU: number;
  endU: number;
  detectionU: number;
}

export interface WorldTrack {
  seed: number;
  name: string;
  minimapPoints: [number, number][]; // original 360x260 coordinates
  points: TrackPoint[]; // world-scale points
  totalLength: number;
  trackWidth: number; // half-width is trackWidth / 2
  drsZones: DrsZone[];
  curbColors: [string, string];
  pitLanePoints: [number, number][];
  wetSector: [number, number]; // [startU, endU] for localized rain
  bounds: { minX: number; maxX: number; minY: number; maxY: number };
}

export interface SkidMark {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  alpha: number;
  color: string;
  width: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

export interface RaceModalOption {
  label: string;
  action: () => [number, string];
}

export interface RaceState {
  laps: number;
  ab: number; // abrasiveness
  ot: number; // overtaking factor
  hl: [number, string][];
  errs: number;
  ov: number;
  cont: number;
  flag: number; // yellow flag remaining ticks
  scMode: SafetyCarMode;
  scTicks: number;
  scCarP: number; // safety car progress on track
  tick: number; // 10Hz equivalent simulation tick counter
  simAccum: number; // fixed timestep accumulator
  speed: number; // 1, 2, 4, 8
  mode: RaceMode;
  paused: boolean;
  done: boolean;
  ll: number; // last lap checked for events
  lastEv: number;
  raining: boolean;
  localizedRain: boolean; // only wetSector is wet
  dryingTrack: boolean; // rain stopping, track drying
  wetness: number; // 0..1 global track wetness
  rainLap: number;
  rainEndLap: number;
  telemetryBlindLaps: number; // sensor failure event
  engineOverheatLaps: number; // engine overheating event
  cornerCutWarnings: number;
  collisionWarnings: number;
  pitRequested: boolean;
  pitRequestedCompound: CompoundKey | null;
  log: string[];
  ln?: number;
  ctl: RaceControls;
  track: WorldTrack;
  cars: RaceCar[];
  pl: RaceCar;
  phys: CarPhysicsState;
  cr: number;
  mate: RaceCar | undefined;
  lead?: RaceCar;
  rafId: number | null;
  lastFrameTime: number;
  skidMarks: SkidMark[];
  particles: Particle[];
  camX: number;
  camY: number;
  camZoom: number;
  activeModal: {
    title: string;
    text: string;
    options: RaceModalOption[];
    result?: [number, string, string];
  } | null;
}

export interface ContractOffer {
  c: Category;
  t: Team;
}
