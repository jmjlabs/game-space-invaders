export type GamePhase = "READY" | "PLAYING" | "PAUSED" | "GAME_OVER";
export type InvaderTier = "SQUID" | "CRAB" | "OCTOPUS";
export type ProjectileOwner = "PLAYER" | "ALIEN";

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface PlayerCannon extends Rect {
  speed: number;
  cooldownSec: number;
  invulnerableSec: number;
}

export interface Invader extends Rect {
  id: number;
  row: number;
  col: number;
  tier: InvaderTier;
  points: number;
  alive: boolean;
}

export interface Projectile extends Rect {
  owner: ProjectileOwner;
  vy: number;
  active: boolean;
}

export interface MysteryUfo extends Rect {
  vx: number;
  points: number;
  active: boolean;
}

export interface Bunker {
  x: number;
  y: number;
  cols: number;
  rows: number;
  cellSize: number;
  cells: Uint8Array;
}

export interface InputState {
  moveAxis: number; // -1..1
  firePressed: boolean;
}

export interface InvadersConfig {
  arenaWidth: number;
  arenaHeight: number;
  hudHeight: number;
  groundY: number;
  formationRows: number;
  formationCols: number;
  initialLives: number;
  playerSpeed: number;
  playerShotSpeed: number;
  alienBombSpeed: number;
  maxPlayerShots: number;
  fixedDt: number;
}

export type InvaderEvent =
  | { type: "PLAYER_SHOOT" }
  | { type: "ALIEN_STEP"; stepIndex: number }
  | { type: "ALIEN_DESTROYED"; points: number }
  | { type: "UFO_DESTROYED"; points: number }
  | { type: "BUNKER_HIT" }
  | { type: "PLAYER_HIT"; livesRemaining: number }
  | { type: "WAVE_CLEARED"; wave: number }
  | { type: "GAME_OVER"; reason: "NO_LIVES" | "INVADED" };

export interface InvadersSnapshot {
  phase: GamePhase;
  score: number;
  highScore: number;
  lives: number;
  wave: number;
  player: Readonly<PlayerCannon>;
  invaders: ReadonlyArray<Readonly<Invader>>;
  aliveCount: number;
  swarmSpeedPxPerSec: number;
  animFrame: 0 | 1;
  projectiles: ReadonlyArray<Readonly<Projectile>>;
  bunkers: ReadonlyArray<Bunker>;
  ufo: Readonly<MysteryUfo> | null;
  gameOverReason: "NO_LIVES" | "INVADED" | null;
}
