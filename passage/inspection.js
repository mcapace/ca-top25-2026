import { profile } from "./collection.js";

// Load the photo relief only when a reader opens the interactive view.
let viewer, loading, box, drag;
const radians = Math.PI / 180;

export function leaveInspection() {
  drag = null;
  if (box) box.classList.remove("turning", "model-ready");
  box = null;
  viewer?.setHost("lounge", null);
}

function revealTexture(rank) {
  if (box && Number(box.dataset.rank) === rank) box.classList.add("model-ready");
}

function lostContext() {
  if (box) box.querySelector('[data-photo="profile"]').click();
  viewer?.dispose();
  viewer = loading = null;
}

function setAngle(degrees) {
  if (!box || !viewer) return;
  const input = box.querySelector(".turn-control input");
  const value = Math.round(Math.max(Number(input.min), Math.min(Number(input.max), degrees)));
  input.value = value;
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
        onTextureReady: revealTexture,
        onTextureError(rank) {
          if (box && Number(box.dataset.rank) === rank) box.querySelector('[data-photo="profile"]').click();
        }
      })
    );
    viewer = await loading;
    if (box !== node || !node.isConnected) return;
    const rank = Number(node.dataset.rank),
      host = node.querySelector(".model-stage");
    viewer.setViewer(rank);
    viewer.setHost("lounge", host);
    setAngle(0);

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
      const range = node.querySelector(".turn-control input");
      setAngle(drag.angle + (dx * (range.max - range.min) * 1.5) / host.clientWidth);
    };
    host.onpointerup = host.onpointercancel = () => {
      drag = null;
    };
    const canvas = host.querySelector("canvas");
    canvas.addEventListener("webglcontextlost", lostContext, { once: true });
  } catch {
    if (box !== node) return;
    node.querySelector('[data-photo="model"]').hidden = true;
    node.querySelector('[data-photo="profile"]').click();
  }
}
