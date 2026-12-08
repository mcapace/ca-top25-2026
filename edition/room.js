// Five photographic proofs hang on a curved gallery wall. The wall and the paper share a camera.
// The still and the HTML panels also work with an unavailable or lost WebGL context.
function galleryLight(canvas, viewport, redraw) {
  let gl;
  try { gl = canvas.getContext("webgl", { alpha: false, antialias: false, depth: false }); } catch { return null; }
  if (!gl) return null;
  const program = gl.createProgram();
  const sources = [
    [gl.VERTEX_SHADER, 'attribute vec2 pos;varying vec2 uv;void main(){uv=pos;gl_Position=vec4(pos,0.,1.);}'],
    [gl.FRAGMENT_SHADER, `precision mediump float;
      varying vec2 uv;
      uniform sampler2D interior;
      uniform vec2 extent;
      uniform float yaw;
      void main(){
        vec2 ray=uv*extent;
        float horizontal=atan(ray.x)+yaw;
        float vertical=ray.y/sqrt(1.+ray.x*ray.x);
        vec2 sampleAt=vec2(.5+horizontal/4.9,.5-vertical/max(1.04,extent.y*2.04));
        gl_FragColor=texture2D(interior,clamp(sampleAt,0.,1.));
      }`],
  ];
  for (const [type, source] of sources) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return null;
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 3,-1, -1,3]), gl.STATIC_DRAW);
  const pos = gl.getAttribLocation(program, "pos");
  gl.enableVertexAttribArray(pos);
  gl.vertexAttribPointer(pos, 2, gl.FLOAT, false, 0, 0);
  const yaw = gl.getUniformLocation(program, "yaw");
  const extent = gl.getUniformLocation(program, "extent");
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D,texture);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  let ready = false;
  const interior = new Image();
  interior.onload = () => {
    if (gl.isContextLost()) return;
    gl.bindTexture(gl.TEXTURE_2D,texture);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,interior);
    ready = true;
    redraw();
  };
  interior.src = new URL("media/tasting-room.webp",import.meta.url).href;
  return (angle, w, h, focal) => {
    if (!ready || gl.isContextLost()) return;
    const scale = Math.min(devicePixelRatio || 1, 1.5, 2160 / w);
    const width = Math.round(w * scale), height = Math.round(h * scale);
    if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; }
    gl.viewport(0, 0, width, height);
    gl.uniform2f(extent, w / (2 * focal), h / (2 * focal));
    gl.uniform1f(yaw, angle);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    viewport.classList.add("has-gl");
  };
}

const spacing = 36 * Math.PI / 180;
const yawAt = index => (index - 2) * spacing;
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));

export class TastingRoom {
  constructor({ viewport, world, canvas, still, onSelect, reduced }) {
    Object.assign(this, { viewport, world, canvas, still, onSelect, reduced });
    this.index = 0;
    this.yaw = this.target = yawAt(0);
    this.active = false;
    this.walls = [];
    this.raf = 0;
    this.ignoreClickUntil = 0;
    if (!reduced.matches && !navigator.connection?.saveData) this.drawGallery = galleryLight(canvas, viewport, () => this.draw());
    canvas.addEventListener("webglcontextlost", event => {
      event.preventDefault();
      viewport.classList.remove("has-gl");
      this.drawGallery = null;
    });
    canvas.addEventListener("webglcontextrestored", () => {
      this.drawGallery = galleryLight(canvas, viewport, () => this.draw());
    });
    new ResizeObserver(() => this.draw()).observe(viewport);
    world.addEventListener("click", event => {
      const wall = event.target.closest("[data-wall]");
      if (!wall || performance.now() < this.ignoreClickUntil) return;
      const index = Number(wall.dataset.wall);
      this.turn(index);
    });
    viewport.addEventListener("keydown", event => {
      if (!["ArrowLeft","ArrowRight","Home","End"].includes(event.key)) return;
      event.preventDefault();
      const position = { ArrowLeft: this.index - 1, ArrowRight: this.index + 1, Home: 0, End: 4 };
      this.turn(position[event.key]);
    });
    viewport.addEventListener("pointerdown", event => {
      if (!event.isPrimary || event.button !== 0 || event.target.closest("#pull,#inspectTap,#deskSize")) return;
      cancelAnimationFrame(this.raf);
      this.drag = { id: event.pointerId, x: event.clientX, y: event.clientY, start: this.yaw, moved: false };
    });
    viewport.addEventListener("pointermove", event => {
      const drag = this.drag;
      if (!drag || event.pointerId !== drag.id) return;
      const dx = event.clientX - drag.x;
      if (!drag.moved && Math.abs(dx) < 7) return;
      if (!drag.moved && Math.abs(event.clientY - drag.y) > 1.4 * Math.abs(dx)) { this.drag = null; return; }
      drag.moved = true;
      viewport.setPointerCapture(event.pointerId);
      this.yaw = clamp(drag.start - dx / this.focal * 1.45, yawAt(0), yawAt(4));
      this.draw();
    });
    const release = event => {
      // A touched wall releases its implicit capture when the viewport takes over the drag.
      if (event.type === "lostpointercapture" && event.target !== viewport) return;
      const drag = this.drag;
      if (!drag || drag.id !== event.pointerId) return;
      this.drag = null;
      if (drag.moved) {
        this.ignoreClickUntil = performance.now() + 300;
        const delta = this.yaw - drag.start;
        let index = Math.round(this.yaw / spacing + 2);
        if (index === this.index && Math.abs(delta) > spacing * .16) index += Math.sign(delta);
        this.turn(index);
      } else this.turn(this.index, false);
    };
    for (const type of ["pointerup","pointercancel","lostpointercapture"]) viewport.addEventListener(type, release);
    viewport.addEventListener("pointerleave", () => { if (this.drag && !this.drag.moved) this.drag = null; });
  }

  setWalls(proofs) {
    this.world.replaceChildren();
    this.walls = proofs.map(proof => {
      const wall = document.createElement("div");
      wall.className = "wall";
      wall.append(proof);
      this.world.append(wall);
      return wall;
    });
  }

  show(index) {
    if (!this.active) this.yaw = yawAt(index);
    this.active = true;
    this.turn(index, false);
  }

  hide() {
    cancelAnimationFrame(this.raf);
    this.active = false;
    this.drag = null;
  }

  turn(index, notify = true) {
    this.index = clamp(index, 0, 4);
    this.target = yawAt(this.index);
    if (notify) this.onSelect(this.index);
    cancelAnimationFrame(this.raf);
    let previous = performance.now();
    const frame = now => {
      if (!this.active) return;
      const settle = this.reduced.matches || Math.abs(this.target - this.yaw) < .0006;
      const weight = 1 - Math.exp(-Math.max(1, now - previous) / 115);
      this.yaw = settle ? this.target : this.yaw + (this.target - this.yaw) * weight;
      previous = now;
      this.draw();
      if (!settle) this.raf = requestAnimationFrame(frame);
    };
    frame(previous);
  }

  draw() {
    if (!this.active) return;
    const w = this.viewport.clientWidth, h = this.viewport.clientHeight;
    if (!w || !h) return;
    const large = document.body.dataset.view === "room";
    this.focal = large ? Math.min(w * (w < 720 ? 1.71 : 1.14),h * 2.15) : w * 1.82;
    this.world.style.perspective = this.focal + "px";
    this.still.style.backgroundPositionX = (50 + this.yaw / yawAt(4) * 46) + "%";
    for (const [i, wall] of this.walls.entries()) {
      const delta = yawAt(i) - this.yaw;
      const visible = Math.abs(delta) < 1.18;
      wall.hidden = !visible;
      if (!visible) continue;
      const x = 1000 * Math.sin(delta), z = this.focal - 1000 * Math.cos(delta);
      wall.style.transform = 'translate3d(' + x + 'px,-18px,' + z + 'px) rotateY(' + (-delta) + 'rad)';
      wall.querySelector(".pick-wall").tabIndex = -1;
    }
    this.drawGallery?.(this.yaw, w, h, this.focal);
  }
}
