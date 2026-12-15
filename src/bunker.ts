import type { Bunker, Rect } from "./types";

/**
 * Creates a classic arched defensive bunker discretized into a 14x10 destructible
 * voxel grid (4px per voxel -> 56x40 px base) with beveled top corners and inner arch cutout.
 */
export function createArchBunker(originX: number, originY: number, cellSize = 4): Bunker {
  const cols = 14;
  const rows = 10;
  const cells = new Uint8Array(cols * rows);

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      // Bevel top outer corners
      if (r === 0 && (c < 2 || c >= cols - 2)) continue;
      if (r === 1 && (c < 1 || c >= cols - 1)) continue;
      // Carve bottom center arch
      if (r >= 7 && c >= 4 && c <= 9) continue;
      if (r === 6 && c >= 5 && c <= 8) continue;

      cells[r * cols + c] = 1;
    }
  }

  return {
    x: originX,
    y: originY,
    cols,
    rows,
    cellSize,
    cells,
  };
}

export function countIntactVoxels(bunker: Bunker): number {
  let count = 0;
  for (let i = 0; i < bunker.cells.length; i++) {
    if (bunker.cells[i] === 1) count += 1;
  }
  return count;
}

/**
 * Checks if `projectile` intersects any intact voxel in `bunker`.
 * Upon impact, carves a blast crater of Manhattan radius `blastRadius` cells
 * so both player shots and alien bombs progressively erode holes through bases.
 */
export function collideAndErodeBunker(
  bunker: Bunker,
  projectile: Rect,
  blastRadius = 1
): boolean {
  const bunkerWidth = bunker.cols * bunker.cellSize;
  const bunkerHeight = bunker.rows * bunker.cellSize;

  if (
    projectile.x + projectile.width < bunker.x ||
    projectile.x > bunker.x + bunkerWidth ||
    projectile.y + projectile.height < bunker.y ||
    projectile.y > bunker.y + bunkerHeight
  ) {
    return false;
  }

  const minCol = Math.max(
    0,
    Math.floor((projectile.x - bunker.x) / bunker.cellSize)
  );
  const maxCol = Math.min(
    bunker.cols - 1,
    Math.floor((projectile.x + projectile.width - bunker.x) / bunker.cellSize)
  );
  const minRow = Math.max(
    0,
    Math.floor((projectile.y - bunker.y) / bunker.cellSize)
  );
  const maxRow = Math.min(
    bunker.rows - 1,
    Math.floor((projectile.y + projectile.height - bunker.y) / bunker.cellSize)
  );

  let hitCol = -1;
  let hitRow = -1;

  for (let r = minRow; r <= maxRow; r++) {
    for (let c = minCol; c <= maxCol; c++) {
      if (bunker.cells[r * bunker.cols + c] === 1) {
        hitCol = c;
        hitRow = r;
        break;
      }
    }
    if (hitCol !== -1) break;
  }

  if (hitCol === -1) {
    return false;
  }

  for (let dr = -blastRadius; dr <= blastRadius; dr++) {
    for (let dc = -blastRadius; dc <= blastRadius; dc++) {
      if (Math.abs(dr) + Math.abs(dc) > blastRadius + 1) continue;
      const nr = hitRow + dr;
      const nc = hitCol + dc;
      if (nr >= 0 && nr < bunker.rows && nc >= 0 && nc < bunker.cols) {
        bunker.cells[nr * bunker.cols + nc] = 0;
      }
    }
  }

  return true;
}

/** Erodes any bunker voxels directly overlapped by descending alien bodies */
export function erodeBunkerByRect(bunker: Bunker, invader: Rect): void {
  const bunkerWidth = bunker.cols * bunker.cellSize;
  const bunkerHeight = bunker.rows * bunker.cellSize;
  if (
    invader.x + invader.width < bunker.x ||
    invader.x > bunker.x + bunkerWidth ||
    invader.y + invader.height < bunker.y ||
    invader.y > bunker.y + bunkerHeight
  ) {
    return;
  }

  for (let r = 0; r < bunker.rows; r++) {
    for (let c = 0; c < bunker.cols; c++) {
      if (bunker.cells[r * bunker.cols + c] === 0) continue;
      const vx = bunker.x + c * bunker.cellSize;
      const vy = bunker.y + r * bunker.cellSize;
      if (
        vx < invader.x + invader.width &&
        vx + bunker.cellSize > invader.x &&
        vy < invader.y + invader.height &&
        vy + bunker.cellSize > invader.y
      ) {
        bunker.cells[r * bunker.cols + c] = 0;
      }
    }
  }
}

export function cloneBunker(b: Bunker): Bunker {
  return {
    x: b.x,
    y: b.y,
    cols: b.cols,
    rows: b.rows,
    cellSize: b.cellSize,
    cells: new Uint8Array(b.cells),
  };
}
