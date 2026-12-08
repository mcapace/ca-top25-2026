import { profile } from "./collection.js";

// Reuse the measured profiles and photographed-side geometry from the original
// viewer. Load Three.js only when a reader chooses to inspect a model.
let viewer, loading, box, drag;
const textured = new Set();
const radians = Math.PI / 180;

export function leaveInspection() {
  drag = null;
  if (box) box.classList.remove("turning", "model-ready");
  box = null;
  viewer?.setHost("lounge", null);
}

function revealTexture(rank) {
  textured.add(rank);
  if (box && Number(box.dataset.rank) === rank) box.classList.add("model-ready");
}

function setAngle(degrees) {
  if (!box || !viewer) return;
  const value = Math.round(Math.max(-48, Math.min(48, degrees)));
  box.querySelector(".turn-control input").value = value;
  viewer.setViewYaw(value * radians);
}
export async function inspect(node) {
  leaveInspection();
  box = node;
  node.classList.add("turning");
  try {
    loading ??= import("../stage3d.js").then(({ createStage }) =>
      createStage({
        cigars: window.CA_TOP25,
        reduced: true,
        textureForRank: profile,
        onTextureReady: revealTexture
      })
    );
    viewer = await loading;
    if (box !== node || !node.isConnected) return;
    const rank = Number(node.dataset.rank),
      host = node.querySelector(".model-stage");
    viewer.setViewer(rank);
    viewer.setHost("lounge", host);
    setAngle(0);
    if (textured.has(rank)) node.classList.add("model-ready");

    // Range input is the keyboard and single-tap alternative to dragging.
    node.querySelector(".turn-control input").oninput = (event) => setAngle(Number(event.target.value));
    host.onpointerdown = (event) => {
      if (event.isPrimary && event.button === 0)
        drag = {
          id: event.pointerId,
          x: event.clientX,
          y: event.clientY,
          angle: viewer.viewYaw() / radians,
          active: false
        };
    };
    host.onpointermove = (event) => {
      if (!drag || drag.id !== event.pointerId) return;
      const dx = event.clientX - drag.x,
        dy = event.clientY - drag.y;
      if (!drag.active) {
        if (Math.abs(dy) > 8 && Math.abs(dy) > Math.abs(dx)) {
          drag = null;
          return;
        }
        if (Math.abs(dx) < 6) return;
        drag.active = true;
        host.setPointerCapture(event.pointerId);
      }
      setAngle(drag.angle + (dx * 100) / host.clientWidth);
    };
    host.onpointerup = host.onpointercancel = () => {
      drag = null;
    };
    const canvas = host.querySelector("canvas");
    canvas.onwebglcontextlost = () => {
      if (!box) return;
      box.querySelector('[data-photo="model"]').hidden = true;
      box.querySelector('[data-photo="profile"]').click();
    };
  } catch {
    if (box !== node) return;
    node.querySelector('[data-photo="model"]').hidden = true;
    node.querySelector('[data-photo="profile"]').click();
  }
}
