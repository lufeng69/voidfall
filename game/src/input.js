// Input: keyboard + mouse state with edge detection (pressed this frame).
// The game polls this every frame; main.js clears the edges after each tick.

export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.pressed = new Set(); // keys pressed since last clear
    this.mouseX = 0;
    this.mouseY = 0;
    this.mouseDown = false;
    this.mouseClicked = false; // true for one frame after a click
    this.canvas = canvas;
    this.onFirstGesture = null;
    this._gestured = false;

    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
      if (!e.repeat) this.pressed.add(e.code);
      this.keys.add(e.code);
      this._gesture();
    });
    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });
    canvas.addEventListener('mousemove', (e) => {
      const r = canvas.getBoundingClientRect();
      this.mouseX = (e.clientX - r.left) * (canvas.width / r.width);
      this.mouseY = (e.clientY - r.top) * (canvas.height / r.height);
    });
    canvas.addEventListener('mousedown', (e) => {
      this.mouseDown = true;
      this.mouseClicked = true;
      const r = canvas.getBoundingClientRect();
      this.mouseX = (e.clientX - r.left) * (canvas.width / r.width);
      this.mouseY = (e.clientY - r.top) * (canvas.height / r.height);
      this._gesture();
    });
    window.addEventListener('mouseup', () => {
      this.mouseDown = false;
    });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  _gesture() {
    if (!this._gestured) {
      this._gestured = true;
      if (this.onFirstGesture) this.onFirstGesture();
    }
  }

  down(code) {
    return this.keys.has(code);
  }

  wasPressed(code) {
    return this.pressed.has(code);
  }

  clearEdges() {
    this.pressed.clear();
    this.mouseClicked = false;
  }

  // Build the plain input object the logic consumes each tick.
  // mouseWorld converts the cursor to world coordinates for aiming.
  toLogicInput(mouseWorld) {
    return {
      up: this.down('KeyW') || this.down('ArrowUp'),
      down: this.down('KeyS') || this.down('ArrowDown'),
      left: this.down('KeyA') || this.down('ArrowLeft'),
      right: this.down('KeyD') || this.down('ArrowRight'),
      mine: this.down('Space'),
      interact: this.down('KeyE'),
      interactPressed: this.wasPressed('KeyE'),
      firePressed: this.mouseClicked,
      fireKeyPressed: this.wasPressed('KeyX'),
      fireX: mouseWorld ? mouseWorld.x : null,
      fireY: mouseWorld ? mouseWorld.y : null,
    };
  }
}
