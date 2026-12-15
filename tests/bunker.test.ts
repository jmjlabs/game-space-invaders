import { describe, expect, test } from "bun:test";
import {
  collideAndErodeBunker,
  countIntactVoxels,
  createArchBunker,
} from "../src/bunker";

describe("Destructible Voxel Bunkers", () => {
  test("erodes voxel blast craters from both upward player shots and downward alien bombs", () => {
    const bunker = createArchBunker(100, 460, 4);
    const initialVoxels = countIntactVoxels(bunker);
    expect(initialVoxels).toBeGreaterThan(80);

    // Player laser hitting bottom-left pillar of bunker
    const playerLaser = { x: 106, y: 492, width: 3, height: 12 };
    expect(collideAndErodeBunker(bunker, playerLaser, 1)).toBe(true);
    const afterPlayerShot = countIntactVoxels(bunker);
    expect(afterPlayerShot).toBeLessThan(initialVoxels);

    // Alien bomb hitting top crown of bunker
    const alienBomb = { x: 124, y: 460, width: 4, height: 12 };
    expect(collideAndErodeBunker(bunker, alienBomb, 1)).toBe(true);
    expect(countIntactVoxels(bunker)).toBeLessThan(afterPlayerShot);
  });

  test("shots passing cleanly through eroded crater tunnels do not collide", () => {
    const bunker = createArchBunker(100, 460, 4);
    // Carve out an entire vertical column x = 104..107
    for (let r = 0; r < bunker.rows; r++) {
      bunker.cells[r * bunker.cols + 1] = 0;
    }

    const laserInTunnel = { x: 104.5, y: 462, width: 2, height: 10 };
    expect(collideAndErodeBunker(bunker, laserInTunnel, 1)).toBe(false);
  });
});
