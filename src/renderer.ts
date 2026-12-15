import type { Invader, InvadersConfig, InvadersSnapshot } from "./types";

const PALETTE = {
  charcoal: "#111312",
  paper: "#FAF9F6",
  emeraldDeep: "#1B634B",
  emeraldBright: "#56C29C",
  ufoCoral: "#E06C75",
  amber: "#E5C07B",
  mutedLine: "#2C302E",
};

/** 8x8 pixel-art bitmaps (2 animation frames per alien tier) */
const SPRITES: Record<string, [string[], string[]]> = {
  SQUID: [
    [
      "...11...",
      "..1111..",
      ".111111.",
      "11.11.11",
      "11111111",
      "..1..1..",
      ".1.11.1.",
      "1.1..1.1",
    ],
    [
      "...11...",
      "..1111..",
      ".111111.",
      "11.11.11",
      "11111111",
      ".1.11.1.",
      "1......1",
      ".1....1.",
    ],
  ],
  CRAB: [
    [
      ".1....1.",
      "..1..1..",
      ".111111.",
      "11.11.11",
      "11111111",
      "1.1111.1",
      "1.1..1.1",
      "..1111..",
    ],
    [
      ".1....1.",
      "1.1..1.1",
      "11111111",
      "11.11.11",
      "11111111",
      ".111111.",
      "..1..1..",
      ".1....1.",
    ],
  ],
  OCTOPUS: [
    [
      "..1111..",
      "11111111",
      "11111111",
      "11.11.11",
      "11111111",
      "..11.11.",
      ".11...11",
      "..11.11.",
    ],
    [
      "..1111..",
      "11111111",
      "11111111",
      "11.11.11",
      "11111111",
      ".11..11.",
      "11.11.11",
      "11....11",
    ],
  ],
};

export class InvadersRenderer {
  private readonly ctx: CanvasRenderingContext2D;
  private readonly config: InvadersConfig;

  constructor(canvas: HTMLCanvasElement, config: InvadersConfig) {
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Unable to acquire 2D canvas context");
    }
    this.ctx = ctx;
    this.config = config;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = config.arenaWidth * dpr;
    canvas.height = config.arenaHeight * dpr;
    this.ctx.scale(dpr, dpr);
  }

  public render(snap: InvadersSnapshot): void {
    const { ctx, config } = this;
    ctx.fillStyle = PALETTE.charcoal;
    ctx.fillRect(0, 0, config.arenaWidth, config.arenaHeight);

    this.drawTopInfoBar(snap);
    this.drawGroundLine();
    this.drawBunkers(snap);
    this.drawPlayerCannon(snap);
    this.drawInvaders(snap);
    this.drawMysteryUfo(snap);
    this.drawProjectiles(snap);

    if (snap.phase !== "PLAYING") {
      this.drawOverlayModal(snap);
    }
  }

  private drawTopInfoBar(snap: InvadersSnapshot): void {
    const { ctx, config } = this;
    ctx.strokeStyle = PALETTE.mutedLine;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, config.hudHeight);
    ctx.lineTo(config.arenaWidth, config.hudHeight);
    ctx.stroke();

    ctx.font = '700 15px ui-monospace, "SFMono-Regular", Menlo, monospace';
    ctx.fillStyle = PALETTE.paper;
    ctx.textAlign = "left";
    ctx.fillText(`SCORE: ${String(snap.score).padStart(5, "0")}`, 22, 30);

    ctx.textAlign = "center";
    ctx.fillStyle = PALETTE.emeraldBright;
    ctx.fillText(
      `HI-SCORE: ${String(snap.highScore).padStart(5, "0")}  |  WAVE ${snap.wave}`,
      config.arenaWidth / 2,
      30
    );

    ctx.textAlign = "right";
    ctx.fillStyle = PALETTE.paper;
    ctx.fillText(`LIVES: ${snap.lives}`, config.arenaWidth - 115, 30);

    // Mini cannon life icons
    for (let i = 0; i < snap.lives; i++) {
      const ix = config.arenaWidth - 96 + i * 26;
      ctx.fillStyle = PALETTE.emeraldBright;
      ctx.fillRect(ix, 21, 18, 9);
      ctx.fillRect(ix + 7, 17, 4, 4);
    }
  }

  private drawGroundLine(): void {
    const { ctx, config } = this;
    ctx.strokeStyle = PALETTE.emeraldBright;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(16, config.groundY);
    ctx.lineTo(config.arenaWidth - 16, config.groundY);
    ctx.stroke();
  }

  private drawBunkers(snap: InvadersSnapshot): void {
    const { ctx } = this;
    ctx.fillStyle = PALETTE.emeraldDeep;
    for (const b of snap.bunkers) {
      for (let r = 0; r < b.rows; r++) {
        for (let c = 0; c < b.cols; c++) {
          if (b.cells[r * b.cols + c] === 1) {
            ctx.fillRect(
              b.x + c * b.cellSize,
              b.y + r * b.cellSize,
              b.cellSize - 0.3,
              b.cellSize - 0.3
            );
          }
        }
      }
    }
  }

  private drawPlayerCannon(snap: InvadersSnapshot): void {
    const { ctx } = this;
    const p = snap.player;
    if (p.invulnerableSec > 0 && Math.floor(p.invulnerableSec * 12) % 2 === 0) {
      return;
    }

    ctx.fillStyle = PALETTE.emeraldBright;
    ctx.fillRect(p.x, p.y + 8, p.width, p.height - 8);
    ctx.fillRect(p.x + 10, p.y + 4, p.width - 20, 4);
    ctx.fillRect(p.x + p.width / 2 - 2.5, p.y, 5, 5);
  }

  private drawInvaders(snap: InvadersSnapshot): void {
    for (const inv of snap.invaders) {
      if (!inv.alive) continue;
      this.drawAlienSprite(inv, snap.animFrame);
    }
  }

  private drawAlienSprite(inv: Invader, frame: 0 | 1): void {
    const { ctx } = this;
    const pair = SPRITES[inv.tier];
    if (!pair) return;
    const bitmap = pair[frame];

    ctx.fillStyle =
      inv.tier === "SQUID"
        ? PALETTE.emeraldBright
        : inv.tier === "CRAB"
          ? PALETTE.paper
          : "#B9B8B2";

    const pw = inv.width / 8;
    const ph = inv.height / 8;

    for (let r = 0; r < 8; r++) {
      const rowStr = bitmap[r]!;
      for (let c = 0; c < 8; c++) {
        if (rowStr[c] === "1") {
          ctx.fillRect(inv.x + c * pw, inv.y + r * ph, pw - 0.2, ph - 0.2);
        }
      }
    }
  }

  private drawMysteryUfo(snap: InvadersSnapshot): void {
    if (!snap.ufo || !snap.ufo.active) return;
    const { ctx } = this;
    const u = snap.ufo;
    ctx.fillStyle = PALETTE.ufoCoral;
    ctx.fillRect(u.x + 8, u.y, u.width - 16, 6);
    ctx.fillRect(u.x, u.y + 6, u.width, 7);
    ctx.fillStyle = PALETTE.paper;
    ctx.fillRect(u.x + 8, u.y + 8, 4, 3);
    ctx.fillRect(u.x + u.width / 2 - 2, u.y + 8, 4, 3);
    ctx.fillRect(u.x + u.width - 12, u.y + 8, 4, 3);
  }

  private drawProjectiles(snap: InvadersSnapshot): void {
    const { ctx } = this;
    for (const p of snap.projectiles) {
      if (!p.active) continue;
      ctx.fillStyle = p.owner === "PLAYER" ? PALETTE.emeraldBright : PALETTE.amber;
      ctx.fillRect(p.x, p.y, p.width, p.height);
    }
  }

  private drawOverlayModal(snap: InvadersSnapshot): void {
    const { ctx, config } = this;
    const cx = config.arenaWidth / 2;
    const cy = config.arenaHeight / 2 + 25;

    let headline = "";
    let subline = "";

    if (snap.phase === "READY") {
      headline = "DEFEND THE SECTOR";
      subline = "Press SPACE or Click New Game to Launch";
    } else if (snap.phase === "PAUSED") {
      headline = "BATTLE PAUSED";
      subline = "Press P or Click Pause to Resume";
    } else if (snap.phase === "GAME_OVER") {
      headline =
        snap.gameOverReason === "INVADED"
          ? `GAME OVER — PERIMETER BREACHED (${snap.score})`
          : `GAME OVER — CANNON DESTROYED (${snap.score})`;
      subline = "Click New Game or Press P to Restart";
    }

    ctx.fillStyle = PALETTE.charcoal;
    ctx.fillRect(cx - 245, cy - 42, 490, 84);
    ctx.strokeStyle = PALETTE.emeraldBright;
    ctx.lineWidth = 2;
    ctx.strokeRect(cx - 245, cy - 42, 490, 84);

    ctx.textAlign = "center";
    ctx.fillStyle = PALETTE.paper;
    ctx.font = '700 18px ui-monospace, "SFMono-Regular", Menlo, monospace';
    ctx.fillText(headline, cx, cy - 8);

    ctx.fillStyle = PALETTE.emeraldBright;
    ctx.font = '400 13px ui-monospace, "SFMono-Regular", Menlo, monospace';
    ctx.fillText(subline, cx, cy + 18);
  }
}
