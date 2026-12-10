// The archive supplies one side photograph. Its alpha channel defines the outline
// at every angle. Only the inside of the photographed wrapper has relief.
import * as T from "./vendor/three.module.min.js";

const radians = Math.PI / 180;
const yawLimit = 16 * radians;
const pitchLimit = 8 * radians;
const clamp = T.MathUtils.clamp;

function surface(image) {
  const width = 256;
  const aspect = image.height / image.width;
  const height = Math.max(1, Math.round(width * aspect));
  const sample = document.createElement("canvas");
  sample.width = width;
  sample.height = height;
  const context = sample.getContext("2d", { willReadFrequently: true });
  context.drawImage(image, 0, 0, width, height);
  const pixels = context.getImageData(0, 0, width, height).data;
  const top = new Int16Array(width).fill(height);
  const bottom = new Int16Array(width).fill(-1);
  let left = width,
    right = -1;
  for (let x = 0; x < width; x++) {
    for (let y = 0; y < height; y++) {
      if (pixels[(y * width + x) * 4 + 3] < 128) continue;
      top[x] = Math.min(top[x], y);
      bottom[x] = y;
    }
    if (bottom[x] >= 0) {
      left = Math.min(left, x);
      right = x;
    }
  }
  const geometry = new T.PlaneGeometry(1, aspect, 128, Math.max(16, Math.ceil(height / 2)));
  const uv = geometry.attributes.uv;
  const position = geometry.attributes.position;
  for (let i = 0; i < uv.count; i++) {
    const x = uv.getX(i) * (width - 1);
    const column = Math.round(x);
    const y = (1 - uv.getY(i)) * (height - 1);
    const thickness = bottom[column] - top[column];
    const inset = Math.min(y - top[column], bottom[column] - y);
    if (inset <= 2 || thickness <= 0) continue;
    // The cap, foot and outer contour all stay on the original image plane.
    const along = Math.min(x - left, right - x) / Math.max(1, right - left);
    const endGuard = T.MathUtils.smoothstep(along, 0.075, 0.2);
    const rim = T.MathUtils.smoothstep(inset, 2, 6);
    const cross = (2 * y - bottom[column] - top[column]) / thickness;
    position.setZ(i, ((0.4 * thickness) / width) * (1 - cross * cross) * endGuard * rim);
  }
  geometry.computeVertexNormals();
  return geometry;
}

const vertexShader = `
  varying vec2 photoUV;
  varying vec3 reliefNormal;
  void main() {
    photoUV = uv;
    reliefNormal = normal;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;

const fragmentShader = `
  uniform sampler2D photograph;
  uniform vec2 lightOffset;
  varying vec2 photoUV;
  varying vec3 reliefNormal;
  void main() {
    vec4 ink = texture2D(photograph, photoUV);
    vec3 normal = normalize(reliefNormal);
    vec3 source = vec3((0.5 - photoUV.x) * 0.6, 0.5, 1.0);
    float rest = max(0.0, dot(normal, normalize(source)));
    float light = max(0.0, dot(normal, normalize(source + vec3(lightOffset, 0.0))));
    gl_FragColor = vec4(ink.rgb * (1.0 + 0.38 * (light - rest)), ink.a);
    #include <colorspace_fragment>
  }`;

export function createStage({
  cigars,
  reduced,
  textureForRank = (rank) => `assets/k${rank}.webp`,
  onTextureReady,
  onTextureError,
  resolutionScale = 1
}) {
  const ranks = new Set(cigars.map((cigar) => cigar.rank));
  const weak = (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 4;
  const renderer = new T.WebGLRenderer({ alpha: true, antialias: !weak });
  renderer.setPixelRatio(Math.min(weak ? 1.5 : 2, devicePixelRatio * resolutionScale));
  const canvas = renderer.domElement;
  canvas.className = "stage-canvas";
  canvas.setAttribute("aria-hidden", "true");
  const camera = new T.OrthographicCamera(-0.5, 0.5, 0.5, -0.5, 0.1, 10);
  camera.position.z = 2;
  const scene = new T.Scene();
  const uniforms = { photograph: { value: null }, lightOffset: { value: new T.Vector2() } };
  const material = new T.ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader,
    transparent: true,
    depthWrite: false
  });
  const loader = new T.TextureLoader();
  const cache = new Map();
  const textureBudget = weak ? 3 : 6;
  let disposed = false,
    host = null,
    active = null,
    rank = 0,
    paintedRank = 0;
  let yaw = 0,
    pitch = 0,
    lightX = 0,
    lightY = 0,
    raf = 0,
    margin = 1;
  let width = 0,
    height = 0;

  function queue() {
    if (!disposed && !raf && host && rank && !document.hidden) raf = requestAnimationFrame(paint);
  }
  function free(entry) {
    entry.mesh.geometry.dispose();
    entry.texture.dispose();
  }
  function trimCache() {
    for (const [key, entry] of cache) {
      if (cache.size <= textureBudget) break;
      if (entry && entry !== active && key !== rank) {
        cache.delete(key);
        free(entry);
      }
    }
  }
  function load(key) {
    // Leave the DOM photograph visible while the WebGL texture is in flight.
    cache.set(key, null);
    function fail() {
      if (disposed) return;
      cache.set(key, false);
      onTextureError?.(key);
    }
    loader.load(
      textureForRank(key),
      (texture) => {
        if (disposed) return texture.dispose();
        try {
          const geometry = surface(texture.image);
          texture.colorSpace = T.SRGBColorSpace;
          texture.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
          cache.set(key, { mesh: new T.Mesh(geometry, material), texture });
          trimCache();
          queue();
        } catch {
          texture.dispose();
          fail();
        }
      },
      undefined,
      fail
    );
  }
  function paint(time) {
    raf = 0;
    if (!host?.isConnected || !rank) return;
    if (!cache.has(rank)) load(rank);
    const entry = cache.get(rank);
    if (!entry) return;
    if (active !== entry) {
      if (active) scene.remove(active.mesh);
      active = entry;
      scene.add(entry.mesh);
      // Mark a revisited photograph as recent, including a swipe back in the gallery.
      cache.delete(rank);
      cache.set(rank, entry);
      trimCache();
      uniforms.photograph.value = entry.texture;
    }
    const w = host.clientWidth,
      h = host.clientHeight;
    if (!w || !h) return;
    if (w !== width || h !== height) {
      renderer.setSize(w, h, false);
      width = w;
      height = h;
    }
    const aspect = w / h;
    const photoAspect = entry.texture.image.width / entry.texture.image.height;
    const halfWidth = (margin * Math.max(1, aspect / photoAspect)) / 2;
    camera.right = halfWidth;
    camera.left = -halfWidth;
    camera.top = halfWidth / aspect;
    camera.bottom = -camera.top;
    camera.updateProjectionMatrix();
    const turn = clamp(yaw + (reduced ? 0 : 0.02 * Math.sin(time / 1600)), -yawLimit, yawLimit);
    entry.mesh.rotation.set(pitch, turn, turn * 0.12);
    uniforms.lightOffset.value.set(
      (0.68 * turn) / yawLimit + lightX * 0.52,
      (0.28 * turn) / yawLimit + (0.4 * pitch) / pitchLimit + lightY * 0.42
    );
    renderer.render(scene, camera);
    if (paintedRank !== rank) {
      paintedRank = rank;
      onTextureReady?.(rank);
    }
    if (!reduced) queue();
  }
  function visibility() {
    if (document.hidden) {
      cancelAnimationFrame(raf);
      raf = 0;
    } else queue();
  }
  const sizes = new ResizeObserver(queue);
  document.addEventListener("visibilitychange", visibility);
  return {
    setHost(name, node) {
      sizes.disconnect();
      host?.classList.remove("live");
      host = node || null;
      paintedRank = 0;
      if (!host) {
        canvas.remove();
        return;
      }
      margin = name === "lounge" || name === "viewer" ? 1.06 : 1;
      host.appendChild(canvas);
      host.classList.add("live");
      sizes.observe(host);
      queue();
    },
    setViewer(next) {
      rank = ranks.has(next) ? next : 0;
      if (cache.get(rank) === false) cache.delete(rank);
      yaw = pitch = 0;
      paintedRank = 0;
      queue();
    },
    setViewYaw(value) {
      yaw = clamp(value, -yawLimit, yawLimit);
      queue();
    },
    setViewPose(turn, tilt) {
      yaw = clamp(turn, -yawLimit, yawLimit);
      pitch = clamp(tilt, -pitchLimit, pitchLimit);
      queue();
    },
    setLight(x, y) {
      lightX = clamp(x, -1, 1);
      lightY = clamp(y, -1, 1);
      queue();
    },
    viewYaw: () => yaw,
    nudge(_name, dx) {
      yaw = clamp(yaw + dx * 0.0022, -yawLimit, yawLimit);
      queue();
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(raf);
      sizes.disconnect();
      document.removeEventListener("visibilitychange", visibility);
      host?.classList.remove("live");
      host = null;
      canvas.remove();
      for (const entry of cache.values()) {
        if (entry) free(entry);
      }
      cache.clear();
      material.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    }
  };
}
