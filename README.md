# game-space-invaders

Fixed-timestep HTML5 Canvas Space Invaders arcade engine written in strict TypeScript, featuring a $5 	imes 11$ synchronized alien swarm with survivor-acceleration kinematics, voxel-erodible defensive bunkers, Mystery UFO bonus encounters, and tempo-adaptive procedural audio.

Live Demo: `https://jmjlabs.github.io/game-space-invaders/`

---

## System Intention & Functional Specification

The engineering goal of `game-space-invaders` is to model a deterministic fixed-shooter wave defence engine combining collective swarm motion, per-entity collision resolution, and destructible terrain:

1. **Arena HUD, Player Cannon, 4 Defensive Bases & Ground Plane:** Renders the top telemetry strip (Score, High Score, Wave, 3 Lives), bottom horizontally constrained laser cannon, four arched voxel bunkers, and ground perimeter line.
2. **$5 	imes 11$ Synchronized Alien Formation:** Populates 55 invaders across 3 distinct point tiers (Squid `30 pts`, Crab `20 pts`, Octopus `10 pts`) that sweep in unison while retaining individual hitboxes and alive flags.
3. **Edge Step-Down & Dynamic Swarm Acceleration:** Reverses formation direction and steps downward whenever the outermost living invader touches the arena margin, increasing horizontal velocity both per step-down and non-linearly as the swarm thins.
4. **Bi-Directional Projectiles & Destructible Voxel Bunkers:** Supports player laser firing, column-bottom alien bomb drops, mid-air shot interception, and localized blast-crater erosion on defensive bases from both friendly fire and alien ordnance.
5. **End-Game Conditions, Mystery Ship & Tempo Audio:** Terminates the match when all 3 player lives are exhausted or any surviving alien breaches the cannon plane, provides instant new-game restart, spawns periodic top-lane Mystery UFOs, and scales the 4-note Web Audio bass march tempo dynamically with swarm velocity.

---

## Architecture & Data Flow

```text
+--------------------------+     +----------------------------+
| InvadersInputController  |     |   requestAnimationFrame    |
|  (Left/Right Axis, Fire) |     |    (Variable Frame Time)   |
+------------+-------------+     +--------------+-------------+
             |                                  |
             v                                  v
+----------------------------------------------------------------------------+
|                   SpaceInvadersEngine (120 Hz Accumulator)                 |
|  [Phase FSM: READY -> PLAYING <-> PAUSED -> GAME_OVER]                     |
|  - Dynamic bounding-box calculation over surviving invaders                |
|  - Active bottom-of-column shooter selection for alien bomb drops          |
|  - Survivor-ratio & step-down velocity curve                               |
+--------------+----------------------+-----------------------+--------------+
               |                      |                       |
               v                      v                       v
  +-------------------------+  +--------------------+  +---------------------+
  |  Voxel Bunker Grid (x4) |  |  InvadersRenderer  |  | InvadersAudio (Web) |
  | - 14x10 Uint8Array mask |  | - 2-frame 8x8 art  |  | - 4-note bass march |
  | - Manhattan crater carve|  | - Voxel shield pass|  |   synced to speed   |
  +-------------------------+  +--------------------+  +---------------------+
```

---

## Module Responsibilities

| Module | Path | Responsibility |
| :--- | :--- | :--- |
| **Types & Contracts** | `src/types.ts` | Entity schemas (`Invader`, `Projectile`, `Bunker`, `MysteryUfo`), game phase unions, and engine telemetry snapshots. |
| **Voxel Bunker System** | `src/bunker.ts` | $14 	imes 10$ `Uint8Array` arch mask generator, projectile-to-voxel intersection, Manhattan blast-crater erosion, and alien body overlap carving. |
| **Simulation Engine** | `src/engine.ts` | 120 Hz fixed-timestep physics, dynamic swarm edge detection, column-bottom bomb targeting, wave progression, and dual game-over checks. |
| **Canvas Renderer** | `src/renderer.ts` | HiDPI 2D Canvas renderer drawing 2-frame $8 	imes 8$ procedural pixel-art alien bitmaps, eroded bunker voxels, HUD life icons, and overlays. |
| **Audio Synthesizer** | `src/audio.ts` | Asset-free 4-note descending bass ostinato (`110 -> 98 -> 87.3 -> 82.4 Hz`) whose cadence accelerates with swarm speed, plus SFX cues. |
| **Input Controller** | `src/input.ts` | Polling-based horizontal movement axis and non-blocking fire state reader. |

---

## Design Decisions & Trade-offs

1. **Live Swarm Bounding-Box Recomputation vs. Fixed Formation Origin Bounds**
   - *Decision:* Recompute `[minX, maxX]` exclusively across *surviving* invaders every tick rather than clamping a static 11-column container.
   - *Trade-off:* Costs 55 scalar comparisons per tick ($O(N)$ where $N = 55$), enabling authentic arcade tactics where clearing outer columns lets the remaining central aliens travel all the way to the screen edges before stepping down.
2. **`Uint8Array` Voxel Bitmasks for Bunkers vs. Pre-Baked Damage Sprites**
   - *Decision:* Represent each of the 4 bases as a $14 	imes 10$ `Uint8Array` voxel grid (`4 px` cells) and carve Manhattan blast craters at exact impact coordinates.
   - *Trade-off:* Allows players to bore precision "sniping tunnels" upward through their own cover while alien bombs authentically punch through existing craters rather than decrementing a coarse whole-bunker HP counter.
3. **Quadratic Survivor-Acceleration Curve + Step-Down Boost**
   - *Decision:* Model horizontal swarm speed as $(v_{	ext{base}} + 7 \cdot S_{	ext{downs}}) 	imes (1 + 3.8 \cdot (1 - rac{N_{	ext{alive}}}{55})^2)$.
   - *Trade-off:* Keeps early 55-alien waves methodical while smoothly ramping the final 1–3 survivors into high-speed targets, driving both gameplay tension and the Web Audio march beat from a single velocity source.

---

## Time & Space Complexity

| Operation | Time Complexity | Space Complexity | Notes |
| :--- | :---: | :---: | :--- |
| Swarm Edge & Step Tick | $O(N)$ | $O(1)$ | $N = 55$ invaders per wave. |
| Column-Bottom Shooter Pick | $O(N)$ | $O(C)$ | Groups alive invaders across $C = 11$ columns. |
| Projectile-Bunker Erosion | $O(B \cdot r^2)$ | $O(1)$ | $B = 4$ bunkers, crater radius $r = 1$ cell ($560$ total voxels in RAM). |
| Projectile-Swarm Collision | $O(P \cdot N)$ | $O(1)$ | $P \le 6$ active projectiles $	imes$ $55$ invaders. |
| Frame Render Pass | $O(N \cdot 64 + B \cdot 140)$ | $O(1)$ | $8 	imes 8$ bitmap cells per alive alien + active bunker voxels. |

---

## Edge Cases Handled

- **Eliminated Outer Columns Extending Sweep Travel:** Destroying columns `0..2` immediately widens horizontal travel distance to the left margin instead of triggering invisible ghost rebounds where dead columns used to sit.
- **Shots Passing Through Eroded Bunker Tunnels:** Collision checks test individual intact voxels inside the projectile's overlapped sub-grid rather than the bunker's outer bounding box, so shots fly cleanly through hollowed craters.
- **Descending Aliens Overlapping Intact Bunkers:** When low-altitude invaders sweep across the bunker row, `erodeBunkerByRect` shears away overlapped top voxels rather than leaving shields floating over alien sprites.
- **Post-Hit Spawn Camping Protection:** Losing a life grants `1.25s` of flashing invulnerability and re-centers the cannon so stacked consecutive bombs cannot drain all 3 lives on a single frame.
- **Single Active Player Laser Cap:** Matching classic 1978 pacing, a new player shot can fire only after the prior shot impacts an alien, UFO, bomb, bunker, or ceiling—rewarding accuracy over button mashing.

---

## Usage & Verification Commands

```bash
# Install dependencies
bun install

# Typecheck strict TypeScript (zero emit)
make lint

# Run unit & integration test suite
make test

# Build production static bundle into ./dist
make build

# Preview production bundle locally
make serve
```

---

## Key Engineering Learnings

- **Coupling Audio Tempo to Physics Velocity:** Deriving the 4-note bass ostinato interval (`38 / swarmSpeed`) directly from the kinematic swarm velocity eliminates separate audio-state timers and creates automatic audiovisual feedback as invaders speed up.
- **Coarse AABB Rejection Before Voxel Sub-Grid Indexing:** Guarding $14 	imes 10$ voxel scans behind a single outer-bunker AABB check skips $>95\%$ of mid-air projectile ticks in 4 comparisons.
- **Column-Bottom Shooter Filtering:** Restricting bomb drops to the highest-row-index survivor per column prevents upper-row invaders from firing through their own teammates and mirrors hardware-era column lookup tables.

---

## License

MIT License © 2026 Jinto Josan / jmjlabs
