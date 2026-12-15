import { describe, expect, test } from "bun:test";
import { SpaceInvadersEngine } from "../src/engine";

describe("SpaceInvadersEngine Functional Specification Suite", () => {
  test("initializes 5x11 alien formation (55 invaders), 4 bases, and 3 player lives", () => {
    const engine = new SpaceInvadersEngine();
    const snap = engine.getSnapshot();
    expect(snap.lives).toBe(3);
    expect(snap.score).toBe(0);
    expect(snap.invaders.length).toBe(55);
    expect(snap.aliveCount).toBe(55);
    expect(snap.bunkers.length).toBe(4);
  });

  test("clamps player horizontal movement strictly between left and right arena borders", () => {
    const engine = new SpaceInvadersEngine();
    engine.startNewGame();

    for (let i = 0; i < 300; i++) {
      engine.stepFixedTick(1 / 60, { moveAxis: -1, firePressed: false });
    }
    expect(engine.getSnapshot().player.x).toBeGreaterThanOrEqual(20);

    for (let i = 0; i < 400; i++) {
      engine.stepFixedTick(1 / 60, { moveAxis: 1, firePressed: false });
    }
    const p = engine.getSnapshot().player;
    expect(p.x + p.width).toBeLessThanOrEqual(engine.getConfig().arenaWidth - 20);
  });

  test("moves alien swarm in unison, steps down at screen edge, and accelerates on step-down", () => {
    const engine = new SpaceInvadersEngine();
    engine.startNewGame();

    const initialY = engine.getSnapshot().invaders[0]!.y;
    const initialSpeed = engine.getSwarmSpeedPxPerSec();

    // Step until formation hits right border and steps down
    let steppedDown = false;
    for (let i = 0; i < 1200; i++) {
      engine.stepFixedTick(1 / 60, { moveAxis: 0, firePressed: false });
      if (engine.getSnapshot().invaders[0]!.y > initialY) {
        steppedDown = true;
        break;
      }
    }

    expect(steppedDown).toBe(true);
    expect(engine.getSwarmSpeedPxPerSec()).toBeGreaterThan(initialSpeed);
  });

  test("eliminates individual invaders on laser collision, awards tier points, and hits mystery UFO", () => {
    const engine = new SpaceInvadersEngine();
    engine.startNewGame();
    const internal = engine.getInternalStateForTest();

    const targetAlien = internal.invaders[44]!; // Bottom row Octopus (10 pts)
    internal.projectiles.push({
      owner: "PLAYER",
      x: targetAlien.x + 4,
      y: targetAlien.y + 4,
      width: 3,
      height: 12,
      vy: -500,
      active: true,
    });

    engine.stepFixedTick(1 / 120, { moveAxis: 0, firePressed: false });
    expect(targetAlien.alive).toBe(false);
    expect(engine.getSnapshot().aliveCount).toBe(54);
    expect(engine.getSnapshot().score).toBe(10);

    // Verify Mystery UFO bonus collision
    internal.setUfo({
      x: 300,
      y: 60,
      width: 42,
      height: 18,
      vx: 150,
      points: 300,
      active: true,
    });
    internal.projectiles.push({
      owner: "PLAYER",
      x: 310,
      y: 65,
      width: 3,
      height: 12,
      vy: -500,
      active: true,
    });

    engine.stepFixedTick(1 / 120, { moveAxis: 0, firePressed: false });
    expect(engine.getSnapshot().ufo).toBeNull();
    expect(engine.getSnapshot().score).toBe(310);
  });

  test("transitions to GAME_OVER when player loses all 3 lives OR when invaders reach cannon plane", () => {
    // Case A: Lose all 3 lives to alien bombs
    const engineA = new SpaceInvadersEngine();
    engineA.startNewGame();
    const stateA = engineA.getInternalStateForTest();

    for (let hit = 0; hit < 3; hit++) {
      stateA.player.invulnerableSec = 0;
      stateA.projectiles.push({
        owner: "ALIEN",
        x: stateA.player.x + 10,
        y: stateA.player.y + 2,
        width: 4,
        height: 12,
        vy: 250,
        active: true,
      });
      engineA.stepFixedTick(1 / 120, { moveAxis: 0, firePressed: false });
    }

    expect(engineA.getSnapshot().lives).toBe(0);
    expect(engineA.getSnapshot().phase).toBe("GAME_OVER");
    expect(engineA.getSnapshot().gameOverReason).toBe("NO_LIVES");

    // Case B: Invader breaches bottom defence plane
    const engineB = new SpaceInvadersEngine();
    engineB.startNewGame();
    const stateB = engineB.getInternalStateForTest();
    stateB.invaders[54]!.y = stateB.player.y;

    engineB.stepFixedTick(1 / 120, { moveAxis: 0, firePressed: false });
    expect(engineB.getSnapshot().phase).toBe("GAME_OVER");
    expect(engineB.getSnapshot().gameOverReason).toBe("INVADED");
  });
});
