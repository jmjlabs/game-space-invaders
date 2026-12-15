import {
  cloneBunker,
  collideAndErodeBunker,
  createArchBunker,
  erodeBunkerByRect,
} from "./bunker";
import type {
  Bunker,
  GamePhase,
  InputState,
  Invader,
  InvaderEvent,
  InvaderTier,
  InvadersConfig,
  InvadersSnapshot,
  MysteryUfo,
  PlayerCannon,
  Projectile,
  Rect,
} from "./types";

export const DEFAULT_INVADERS_CONFIG: InvadersConfig = {
  arenaWidth: 800,
  arenaHeight: 600,
  hudHeight: 48,
  groundY: 560,
  formationRows: 5,
  formationCols: 11,
  initialLives: 3,
  playerSpeed: 340,
  playerShotSpeed: 560,
  alienBombSpeed: 250,
  maxPlayerShots: 1,
  fixedDt: 1 / 120,
};

const HIGH_SCORE_KEY = "jmjlabs.game-space-invaders.highscore";

export function rectsIntersect(a: Rect, b: Rect): boolean {
  return (
    a.x < b.x + b.width &&
    a.x + a.width > b.x &&
    a.y < b.y + b.height &&
    a.y + a.height > b.y
  );
}

export class SpaceInvadersEngine {
  private readonly config: InvadersConfig;
  private readonly rng: () => number;

  private phase: GamePhase = "READY";
  private score = 0;
  private highScore = 0;
  private lives: number;
  private wave = 1;
  private gameOverReason: "NO_LIVES" | "INVADED" | null = null;

  private player: PlayerCannon;
  private invaders: Invader[] = [];
  private bunkers: Bunker[] = [];
  private projectiles: Projectile[] = [];
  private ufo: MysteryUfo | null = null;

  private swarmDir: 1 | -1 = 1;
  private swarmStepDownCount = 0;
  private marchTimer = 0;
  private marchStepIndex = 0;
  private animFrame: 0 | 1 = 0;
  private bombCooldown = 1.1;
  private ufoSpawnTimer = 14;
  private accumulator = 0;

  private readonly listeners: Array<(ev: InvaderEvent) => void> = [];

  constructor(
    overrides: Partial<InvadersConfig> = {},
    rng: () => number = Math.random
  ) {
    this.config = { ...DEFAULT_INVADERS_CONFIG, ...overrides };
    this.rng = rng;
    this.lives = this.config.initialLives;
    this.highScore = this.loadHighScore();
    this.player = this.createPlayer();
    this.setupNewMatch("READY");
  }

  public onEvent(listener: (ev: InvaderEvent) => void): void {
    this.listeners.push(listener);
  }

  public getConfig(): Readonly<InvadersConfig> {
    return this.config;
  }

  public startNewGame(): void {
    this.setupNewMatch("PLAYING");
  }

  public togglePause(): void {
    if (this.phase === "PLAYING") {
      this.phase = "PAUSED";
    } else if (this.phase === "PAUSED") {
      this.phase = "PLAYING";
    } else if (this.phase === "READY") {
      this.phase = "PLAYING";
    } else if (this.phase === "GAME_OVER") {
      this.startNewGame();
    }
  }

  private setupNewMatch(initialPhase: GamePhase): void {
    this.score = 0;
    this.lives = this.config.initialLives;
    this.wave = 1;
    this.gameOverReason = null;
    this.accumulator = 0;
    this.player = this.createPlayer();
    this.bunkers = this.createFourBunkers();
    this.spawnWaveFormation(this.wave);
    this.projectiles = [];
    this.ufo = null;
    this.ufoSpawnTimer = 12;
    this.phase = initialPhase;
  }

  private createPlayer(): PlayerCannon {
    const width = 40;
    const height = 20;
    return {
      x: (this.config.arenaWidth - width) / 2,
      y: this.config.groundY - height - 6,
      width,
      height,
      speed: this.config.playerSpeed,
      cooldownSec: 0,
      invulnerableSec: 0,
    };
  }

  private createFourBunkers(): Bunker[] {
    const list: Bunker[] = [];
    const count = 4;
    const bunkerWidth = 14 * 4;
    const spacing = (this.config.arenaWidth - count * bunkerWidth) / (count + 1);
    const bunkerY = this.config.groundY - 92;

    for (let i = 0; i < count; i++) {
      const bx = Math.round(spacing + i * (bunkerWidth + spacing));
      list.push(createArchBunker(bx, bunkerY, 4));
    }
    return list;
  }

  public spawnWaveFormation(waveNum: number): void {
    this.invaders = [];
    const startX = 110;
    const startY = Math.min(180, 92 + (waveNum - 1) * 14);
    const cellSpacingX = 48;
    const cellSpacingY = 38;

    let id = 0;
    for (let r = 0; r < this.config.formationRows; r++) {
      const { tier, points, width } = this.tierForRow(r);
      for (let c = 0; c < this.config.formationCols; c++) {
        this.invaders.push({
          id: id++,
          row: r,
          col: c,
          tier,
          points,
          x: startX + c * cellSpacingX + (32 - width) / 2,
          y: startY + r * cellSpacingY,
          width,
          height: 22,
          alive: true,
        });
      }
    }

    this.swarmDir = 1;
    this.swarmStepDownCount = 0;
    this.marchTimer = 0;
    this.animFrame = 0;
    this.bombCooldown = Math.max(0.45, 1.15 - (waveNum - 1) * 0.1);
  }

  private tierForRow(row: number): {
    tier: InvaderTier;
    points: number;
    width: number;
  } {
    if (row === 0) return { tier: "SQUID", points: 30, width: 24 };
    if (row <= 2) return { tier: "CRAB", points: 20, width: 28 };
    return { tier: "OCTOPUS", points: 10, width: 30 };
  }

  /**
   * Computes current horizontal swarm speed (px/s):
   * Accelerates both every time the formation steps down AND as aliens are eliminated.
   */
  public getSwarmSpeedPxPerSec(): number {
    const total = this.config.formationRows * this.config.formationCols;
    const alive = this.countAliveInvaders();
    if (alive <= 0) return 0;

    const eliminationRatio = 1 - alive / total;
    const baseSpeed = 42 + (this.wave - 1) * 8;
    const stepDownBoost = this.swarmStepDownCount * 7;
    const survivorMultiplier = 1 + Math.pow(eliminationRatio, 2) * 3.8;

    return (baseSpeed + stepDownBoost) * survivorMultiplier;
  }

  public advanceFrame(elapsedSec: number, input: InputState): void {
    if (this.phase === "READY" && input.firePressed) {
      this.phase = "PLAYING";
    }
    if (this.phase !== "PLAYING") {
      return;
    }

    const clamped = Math.min(Math.max(0, elapsedSec), 0.1);
    this.accumulator += clamped;
    const dt = this.config.fixedDt;

    while (this.accumulator >= dt && this.phase === "PLAYING") {
      this.stepFixedTick(dt, input);
      this.accumulator -= dt;
    }
  }

  public stepFixedTick(dt: number, input: InputState): void {
    if (this.phase !== "PLAYING") return;

    this.updatePlayer(dt, input);
    this.updateSwarm(dt);
    this.updateMysteryUfo(dt);
    this.updateProjectiles(dt);
    this.checkWaveOrInvasionStatus();
  }

  private updatePlayer(dt: number, input: InputState): void {
    const margin = 20;
    const axis = Math.max(-1, Math.min(1, input.moveAxis));
    this.player.x += axis * this.player.speed * dt;
    this.player.x = Math.max(
      margin,
      Math.min(this.config.arenaWidth - margin - this.player.width, this.player.x)
    );

    if (this.player.cooldownSec > 0) {
      this.player.cooldownSec = Math.max(0, this.player.cooldownSec - dt);
    }
    if (this.player.invulnerableSec > 0) {
      this.player.invulnerableSec = Math.max(0, this.player.invulnerableSec - dt);
    }

    if (input.firePressed && this.player.cooldownSec <= 0) {
      const activePlayerShots = this.projectiles.filter(
        (p) => p.active && p.owner === "PLAYER"
      ).length;

      if (activePlayerShots < this.config.maxPlayerShots) {
        this.projectiles.push({
          owner: "PLAYER",
          x: this.player.x + this.player.width / 2 - 1.5,
          y: this.player.y - 12,
          width: 3,
          height: 12,
          vy: -this.config.playerShotSpeed,
          active: true,
        });
        this.player.cooldownSec = 0.25;
        this.emit({ type: "PLAYER_SHOOT" });
      }
    }
  }

  private updateSwarm(dt: number): void {
    const aliveInvaders = this.invaders.filter((inv) => inv.alive);
    if (aliveInvaders.length === 0) return;

    const speed = this.getSwarmSpeedPxPerSec();
    const dx = this.swarmDir * speed * dt;

    const margin = 22;
    let minX = Infinity;
    let maxX = -Infinity;
    for (const inv of aliveInvaders) {
      if (inv.x < minX) minX = inv.x;
      if (inv.x + inv.width > maxX) maxX = inv.x + inv.width;
    }

    const hitsRightEdge = this.swarmDir === 1 && maxX + dx >= this.config.arenaWidth - margin;
    const hitsLeftEdge = this.swarmDir === -1 && minX + dx <= margin;

    if (hitsRightEdge || hitsLeftEdge) {
      const stepDownPx = 16;
      this.swarmDir = this.swarmDir === 1 ? -1 : 1;
      this.swarmStepDownCount += 1;

      for (const inv of aliveInvaders) {
        inv.y += stepDownPx;
        for (const bunker of this.bunkers) {
          erodeBunkerByRect(bunker, inv);
        }
      }
    } else {
      for (const inv of aliveInvaders) {
        inv.x += dx;
      }
    }

    // Tempo-adaptive march audio & sprite toggle tied directly to current swarm speed
    const marchInterval = Math.max(0.11, Math.min(0.85, 38 / Math.max(1, speed)));
    this.marchTimer += dt;
    if (this.marchTimer >= marchInterval) {
      this.marchTimer -= marchInterval;
      this.animFrame = this.animFrame === 0 ? 1 : 0;
      this.emit({ type: "ALIEN_STEP", stepIndex: this.marchStepIndex++ });
    }

    // Bottom-most invader per active column drops bombs occasionally
    this.bombCooldown -= dt;
    if (this.bombCooldown <= 0) {
      this.dropAlienBomb(aliveInvaders);
      this.bombCooldown = 0.55 + this.rng() * 0.85;
    }
  }

  private dropAlienBomb(aliveInvaders: Invader[]): void {
    const bottomByCol = new Map<number, Invader>();
    for (const inv of aliveInvaders) {
      const existing = bottomByCol.get(inv.col);
      if (!existing || inv.row > existing.row) {
        bottomByCol.set(inv.col, inv);
      }
    }

    const shooters = Array.from(bottomByCol.values());
    if (shooters.length === 0) return;

    const chosen = shooters[Math.floor(this.rng() * shooters.length)]!;
    this.projectiles.push({
      owner: "ALIEN",
      x: chosen.x + chosen.width / 2 - 2,
      y: chosen.y + chosen.height + 2,
      width: 4,
      height: 12,
      vy: this.config.alienBombSpeed,
      active: true,
    });
  }

  private updateMysteryUfo(dt: number): void {
    if (this.ufo && this.ufo.active) {
      this.ufo.x += this.ufo.vx * dt;
      if (this.ufo.x > this.config.arenaWidth + 60 || this.ufo.x + this.ufo.width < -60) {
        this.ufo.active = false;
        this.ufo = null;
      }
      return;
    }

    this.ufoSpawnTimer -= dt;
    if (this.ufoSpawnTimer <= 0) {
      const fromLeft = this.rng() < 0.5;
      const bonusTable = [100, 150, 200, 300];
      const points = bonusTable[Math.floor(this.rng() * bonusTable.length)] ?? 150;
      this.ufo = {
        x: fromLeft ? -44 : this.config.arenaWidth + 8,
        y: this.config.hudHeight + 12,
        width: 42,
        height: 18,
        vx: fromLeft ? 150 : -150,
        points,
        active: true,
      };
      this.ufoSpawnTimer = 14 + this.rng() * 8;
    }
  }

  private updateProjectiles(dt: number): void {
    for (const p of this.projectiles) {
      if (!p.active) continue;
      p.y += p.vy * dt;

      if (p.y + p.height < this.config.hudHeight || p.y > this.config.groundY) {
        p.active = false;
        continue;
      }

      // Both player lasers and alien bombs damage the defensive bunkers
      let hitBunker = false;
      for (const bunker of this.bunkers) {
        if (collideAndErodeBunker(bunker, p, 1)) {
          p.active = false;
          hitBunker = true;
          this.emit({ type: "BUNKER_HIT" });
          break;
        }
      }
      if (hitBunker) continue;

      if (p.owner === "PLAYER") {
        // Player shot vs alien bombs mid-air interception
        for (const other of this.projectiles) {
          if (other.active && other.owner === "ALIEN" && rectsIntersect(p, other)) {
            p.active = false;
            other.active = false;
            break;
          }
        }
        if (!p.active) continue;

        // Player shot vs Mystery UFO
        if (this.ufo && this.ufo.active && rectsIntersect(p, this.ufo)) {
          p.active = false;
          const pts = this.ufo.points;
          this.ufo.active = false;
          this.ufo = null;
          this.awardScore(pts);
          this.emit({ type: "UFO_DESTROYED", points: pts });
          continue;
        }

        // Player shot vs individual invaders
        for (const inv of this.invaders) {
          if (inv.alive && rectsIntersect(p, inv)) {
            inv.alive = false;
            p.active = false;
            this.awardScore(inv.points);
            this.emit({ type: "ALIEN_DESTROYED", points: inv.points });
            break;
          }
        }
      } else {
        // Alien bomb vs Player cannon
        if (this.player.invulnerableSec <= 0 && rectsIntersect(p, this.player)) {
          p.active = false;
          this.lives -= 1;
          this.emit({ type: "PLAYER_HIT", livesRemaining: this.lives });

          if (this.lives <= 0) {
            this.triggerGameOver("NO_LIVES");
            return;
          }

          this.player.invulnerableSec = 1.25;
          this.player.x = (this.config.arenaWidth - this.player.width) / 2;
        }
      }
    }

    let writeIdx = 0;
    for (let i = 0; i < this.projectiles.length; i++) {
      const p = this.projectiles[i]!;
      if (p.active) {
        this.projectiles[writeIdx++] = p;
      }
    }
    this.projectiles.length = writeIdx;
  }

  private checkWaveOrInvasionStatus(): void {
    if (this.phase !== "PLAYING") return;

    let aliveCount = 0;
    for (const inv of this.invaders) {
      if (!inv.alive) continue;
      aliveCount += 1;
      // Invaders reaching the player cannon / ground plane immediately ends the game
      if (inv.y + inv.height >= this.player.y) {
        this.triggerGameOver("INVADED");
        return;
      }
    }

    if (aliveCount === 0) {
      this.wave += 1;
      this.projectiles.length = 0;
      this.spawnWaveFormation(this.wave);
      this.emit({ type: "WAVE_CLEARED", wave: this.wave });
    }
  }

  private triggerGameOver(reason: "NO_LIVES" | "INVADED"): void {
    this.phase = "GAME_OVER";
    this.gameOverReason = reason;
    this.emit({ type: "GAME_OVER", reason });
  }

  private awardScore(pts: number): void {
    this.score += pts;
    if (this.score > this.highScore) {
      this.highScore = this.score;
      try {
        if (typeof localStorage !== "undefined") {
          localStorage.setItem(HIGH_SCORE_KEY, String(this.highScore));
        }
      } catch {
        // Ignore sandbox errors
      }
    }
  }

  private loadHighScore(): number {
    try {
      if (typeof localStorage === "undefined") return 0;
      const raw = localStorage.getItem(HIGH_SCORE_KEY);
      const parsed = raw ? Number.parseInt(raw, 10) : 0;
      return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
    } catch {
      return 0;
    }
  }

  public countAliveInvaders(): number {
    let count = 0;
    for (const inv of this.invaders) {
      if (inv.alive) count += 1;
    }
    return count;
  }

  /** Test inspection & fixture injection helpers */
  public getInternalStateForTest(): {
    player: PlayerCannon;
    invaders: Invader[];
    bunkers: Bunker[];
    projectiles: Projectile[];
    setUfo: (ufo: MysteryUfo | null) => void;
    setPhase: (phase: GamePhase) => void;
  } {
    return {
      player: this.player,
      invaders: this.invaders,
      bunkers: this.bunkers,
      projectiles: this.projectiles,
      setUfo: (u) => {
        this.ufo = u;
      },
      setPhase: (ph) => {
        this.phase = ph;
      },
    };
  }

  public getSnapshot(): InvadersSnapshot {
    return {
      phase: this.phase,
      score: this.score,
      highScore: this.highScore,
      lives: this.lives,
      wave: this.wave,
      player: { ...this.player },
      invaders: this.invaders.map((inv) => ({ ...inv })),
      aliveCount: this.countAliveInvaders(),
      swarmSpeedPxPerSec: this.getSwarmSpeedPxPerSec(),
      animFrame: this.animFrame,
      projectiles: this.projectiles.map((p) => ({ ...p })),
      bunkers: this.bunkers.map(cloneBunker),
      ufo: this.ufo ? { ...this.ufo } : null,
      gameOverReason: this.gameOverReason,
    };
  }

  private emit(ev: InvaderEvent): void {
    for (const fn of this.listeners) {
      fn(ev);
    }
  }
}
