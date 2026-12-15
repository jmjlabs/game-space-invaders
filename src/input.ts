import type { InputState } from "./types";

export class InvadersInputController {
  private readonly pressed = new Set<string>();

  constructor(onTogglePause: () => void) {
    window.addEventListener("keydown", (e) => {
      if (["ArrowLeft", "ArrowRight", "ArrowUp", "Space"].includes(e.code)) {
        e.preventDefault();
      }
      if (e.code === "KeyP" && !e.repeat) {
        onTogglePause();
        return;
      }
      this.pressed.add(e.code);
    });

    window.addEventListener("keyup", (e) => {
      this.pressed.delete(e.code);
    });
  }

  public readInput(): InputState {
    let moveAxis = 0;
    if (this.pressed.has("ArrowLeft") || this.pressed.has("KeyA")) {
      moveAxis -= 1;
    }
    if (this.pressed.has("ArrowRight") || this.pressed.has("KeyD")) {
      moveAxis += 1;
    }

    const firePressed =
      this.pressed.has("Space") ||
      this.pressed.has("ArrowUp") ||
      this.pressed.has("KeyW");

    return { moveAxis, firePressed };
  }
}
