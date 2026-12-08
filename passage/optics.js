// A damped spring is shared by the caustic front and the photo selector.
function spring(value = 0) {
  return { value, speed: 0 };
}
function advance(s, target, dt) {
  s.speed += (255 * (target - s.value) - 24 * s.speed) * dt;
  s.value += s.speed * dt;
  if (Math.abs(s.value - target) < 0.001 && Math.abs(s.speed) < 0.012) {
    s.value = target;
    s.speed = 0;
  }
}
const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)");

function opticalSurface(canvas) {
  const gl = canvas.getContext("webgl", {
    alpha: true,
    depth: false,
    antialias: false,
    premultipliedAlpha: false,
    powerPreference: "low-power"
  });
  if (!gl) return null;
  const vertex =
    "attribute vec2 point; varying vec2 uv; void main(){uv=point*.5+.5;gl_Position=vec4(point,0.,1.);}";
  const fragment = `precision mediump float;
    varying vec2 uv;
    uniform vec2 size;
    uniform float progress, energy, green;
    float smoothUnion(float a, float b, float k) {
      float h=clamp(.5+.5*(b-a)/k,0.,1.);
      return mix(b,a,h)-k*h*(1.-h);
    }
    float capsule(vec2 p,float left,float right,float radius) {
      return length(vec2(p.x-clamp(p.x,left,right),p.y)) - radius;
    }
    void main() {
      float width=size.x/size.y;
      vec2 p=vec2(uv.x*width,uv.y-.5);
      float outside=capsule(p,.49,width-.49,.488);
      float mask=1.-smoothstep(-.028,0.,outside);
      float x=mix(-.48,width+.17,progress);
      vec2 center=vec2(x,.035*sin(progress*4.7));
      float orb=length((p-center)*vec2(.98,1.19))-.415;
      float wake=capsule(p-vec2(0.,-.025),-.85,max(-.85,x-.24),.31);
      float dist=smoothUnion(wake,orb,.20);
      float tail=clamp(1.-(x-p.x)/2.2,0.,1.);
      float body=(1.-smoothstep(-.012,.012,dist))*tail;
      float skin=exp(-64.*abs(dist))*(.55+.45*uv.y)*tail;
      float arc=exp(-44.*abs(orb+.055))*smoothstep(.1,.84,uv.y)*step(x-.2,p.x);
      float shine=exp(-22.*abs(p.x-x+.12+.30*p.y))*body;
      vec3 color=mix(vec3(.9,.47,.10),vec3(.18,.74,.53),green);
      color=mix(color,vec3(1.,.88,.57),clamp(skin+arc+shine*.6,0.,1.));
      float alpha=(.26*body+.70*skin+.52*arc+.23*shine)*mask*energy;
      gl_FragColor=vec4(color,clamp(alpha,0.,.78));
    }`;
  const program = gl.createProgram();
  for (const [type, src] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment]
  ]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, src);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      gl.deleteShader(shader);
      gl.deleteProgram(program);
      return null;
    }
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return null;
  }
  gl.useProgram(program);
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const point = gl.getAttribLocation(program, "point");
  gl.enableVertexAttribArray(point);
  gl.vertexAttribPointer(point, 2, gl.FLOAT, false, 0, 0);
  const u = Object.fromEntries(
    ["size", "progress", "energy", "green"].map((name) => [name, gl.getUniformLocation(program, name)])
  );
  return (progress, energy, green) => {
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(u.size, canvas.width, canvas.height);
    gl.uniform1f(u.progress, progress);
    gl.uniform1f(u.energy, energy);
    gl.uniform1f(u.green, green);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
}

// One small drawing surface travels between buttons and sleeps at rest.
export function enableCaustics() {
  const motion = reducedMotion();
  const selector =
    ".glass-action:not(:disabled),.latch-target[href],.trays button:not(:disabled),.room-handle,.door-pin,.flavor-list button";
  const canvas = document.createElement("canvas");
  canvas.className = "optical-surface";
  canvas.setAttribute("aria-hidden", "true");
  const sweep = spring(),
    intensity = spring();
  let draw,
    attempted = false,
    host = null,
    target = 0,
    energy = 0,
    down = false,
    time = 0,
    frame = 0;
  function stop() {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    down = false;
    host = null;
    canvas.remove();
  }
  function tick(now) {
    frame = 0;
    if (!host?.isConnected || !host.getClientRects().length || document.hidden || motion.matches)
      return stop();
    const dt = Math.min((now - time) / 1000, 1 / 30);
    time = now;
    advance(sweep, target, dt);
    advance(intensity, energy, dt);
    draw(sweep.value, intensity.value, host.closest(".flavor-list") ? 1 : 0);
    if (intensity.value < 0.002 && energy === 0) return stop();
    if (sweep.speed || intensity.speed || sweep.value !== target || intensity.value !== energy)
      frame = requestAnimationFrame(tick);
  }
  function wake() {
    if (frame) return;
    time = performance.now() - 10;
    frame = requestAnimationFrame(tick);
  }
  function activate(button, kind) {
    if (!button || motion.matches || navigator.connection?.saveData) return;
    if (!attempted) {
      attempted = true;
      try {
        draw = opticalSurface(canvas);
      } catch {
        draw = null;
      }
    }
    if (!draw) return;
    const surface = button.querySelector(".door-plate") || button;
    if (host !== surface) {
      host = surface;
      surface.prepend(canvas);
      const scale = Math.min(devicePixelRatio || 1, 1.6);
      canvas.width = Math.max(1, Math.round(surface.clientWidth * scale));
      canvas.height = Math.max(1, Math.round(surface.clientHeight * scale));
      sweep.value = -0.035;
      sweep.speed = 0;
      intensity.value = 0;
      intensity.speed = 0;
    }
    down = kind === "press";
    if (down) {
      intensity.value = Math.max(0.58, intensity.value);
      sweep.speed = Math.max(sweep.speed, 1.35);
    }
    if (down && sweep.value > 0.9) {
      sweep.value = 0.44;
      sweep.speed = 0.7;
    }
    target = down ? 0.94 : 0.74;
    energy = down ? 1 : 0.72;
    wake();
  }
  function release() {
    if (!host) return;
    down = false;
    target = 1.09;
    energy = 0;
    wake();
  }
  document.addEventListener(
    "pointerover",
    (e) => {
      const b = e.target.closest(selector);
      if (e.pointerType !== "touch" && b && !b.contains(e.relatedTarget)) activate(b, "enter");
    },
    { passive: true }
  );
  document.addEventListener(
    "pointerout",
    (e) => {
      if (!down && host && !host.contains(e.relatedTarget)) release();
    },
    { passive: true }
  );
  document.addEventListener(
    "pointerdown",
    (e) => {
      if (e.isPrimary && e.button === 0) activate(e.target.closest(selector), "press");
    },
    { passive: true }
  );
  document.addEventListener(
    "pointerup",
    () => {
      if (down) release();
    },
    { passive: true }
  );
  document.addEventListener("pointercancel", release, { passive: true });
  document.addEventListener("focusin", (e) => {
    if (e.target.matches(selector) && e.target.matches(":focus-visible")) activate(e.target, "enter");
  });
  document.addEventListener("focusout", (e) => {
    if (e.target === host) release();
  });
  document.addEventListener("keydown", (e) => {
    if (!e.repeat && (e.key === "Enter" || e.key === " ")) activate(e.target.closest(selector), "press");
  });
  document.addEventListener("keyup", (e) => {
    if (down && (e.key === "Enter" || e.key === " ")) release();
  });
  canvas.addEventListener("webglcontextlost", () => {
    draw = null;
    stop();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stop();
  });
  motion.addEventListener("change", stop);
}

export function selectionLens(group, activeSelector) {
  const motion = reducedMotion();
  const lens = document.createElement("span");
  lens.className = "selection-lens";
  lens.setAttribute("aria-hidden", "true");
  group.prepend(lens);
  const x = spring(),
    width = spring();
  let toX = 0,
    toWidth = 0,
    time = 0,
    frame = 0;
  function draw() {
    const stretch = Math.min(13, Math.abs(x.speed) * 0.025);
    lens.style.width = Math.max(0, width.value + stretch) + "px";
    lens.style.transform = "translateX(" + (x.value - stretch / 2) + "px)";
  }
  function tick(now) {
    frame = 0;
    const dt = Math.min((now - time) / 1000, 1 / 30);
    time = now;
    advance(x, toX, dt);
    advance(width, toWidth, dt);
    draw();
    if (x.speed || width.speed || x.value !== toX || width.value !== toWidth)
      frame = requestAnimationFrame(tick);
  }
  function align(animate = true) {
    const active = group.querySelector(activeSelector);
    if (!active?.offsetWidth) return;
    if (!lens.style.width) animate = false;
    toX = active.offsetLeft;
    toWidth = active.offsetWidth;
    group.classList.add("has-lens");
    if (!animate || motion.matches) {
      cancelAnimationFrame(frame);
      frame = 0;
      x.value = toX;
      width.value = toWidth;
      x.speed = width.speed = 0;
      draw();
    } else if (!frame) {
      time = performance.now() - 10;
      frame = requestAnimationFrame(tick);
    }
  }
  const resized = () => {
    const active = group.querySelector(activeSelector);
    if (active && (active.offsetLeft !== toX || active.offsetWidth !== toWidth)) align(false);
  };
  const changed = () => align(false);
  motion.addEventListener("change", changed);
  const observer = new ResizeObserver(resized);
  observer.observe(group);
  align(false);
  return {
    align,
    dispose() {
      motion.removeEventListener("change", changed);
      observer.disconnect();
      cancelAnimationFrame(frame);
    }
  };
}
