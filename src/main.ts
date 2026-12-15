import { InvadersAudio } from "./audio";
import { SpaceInvadersEngine } from "./engine";
import { InvadersInputController } from "./input";
import { InvadersRenderer } from "./renderer";

function bootstrap(): void {
  const canvas = document.getElementById(
    "invaders-canvas"
  ) as HTMLCanvasElement | null;
  const startBtn = document.getElementById("start-btn") as HTMLButtonElement | null;
  const pauseBtn = document.getElementById("pause-btn") as HTMLButtonElement | null;
  const soundBtn = document.getElementById("sound-btn") as HTMLButtonElement | null;
  const telemetry = document.getElementById("telemetry");

  if (!canvas) {
    throw new Error("Missing #invaders-canvas element");
  }

  const engine = new SpaceInvadersEngine();
  const audio = new InvadersAudio();
  const renderer = new InvadersRenderer(canvas, engine.getConfig());
  const input = new InvadersInputController(() => engine.togglePause());

  engine.onEvent((ev) => {
    switch (ev.type) {
      case "PLAYER_SHOOT":
        audio.playLaser();
        break;
      case "ALIEN_STEP":
        audio.playMarchStep(ev.stepIndex);
        break;
      case "ALIEN_DESTROYED":
        audio.playAlienHit();
        break;
      case "UFO_DESTROYED":
        audio.playUfoHit();
        break;
      case "PLAYER_HIT":
        audio.playPlayerHit();
        break;
    }
  });

  startBtn?.addEventListener("click", () => {
    engine.startNewGame();
  });

  pauseBtn?.addEventListener("click", () => {
    engine.togglePause();
  });

  soundBtn?.addEventListener("click", () => {
    const active = audio.toggle();
    soundBtn.textContent = `Audio: ${active ? "On" : "Off"}`;
  });

  let prevTime = performance.now();

  const loop = (now: number): void => {
    const dt = (now - prevTime) / 1000;
    prevTime = now;

    engine.advanceFrame(dt, input.readInput());
    const snap = engine.getSnapshot();
    renderer.render(snap);

    if (telemetry) {
      telemetry.textContent = `Swarm: ${snap.aliveCount}/55 | Pace: ${Math.round(snap.swarmSpeedPxPerSec)} px/s | Wave ${snap.wave}`;
    }

    requestAnimationFrame(loop);
  };

  requestAnimationFrame(loop);
}

if (typeof window !== "undefined" && typeof document !== "undefined") {
  bootstrap();
}
