// A moving photograph is available immediately. Enhance it with the measured 3D
// profile only when someone interacts with the visible cover.
export function lightPhotograph(card, record, photo) {
  const studio = card.querySelector(".studio");
  const product = studio.querySelector(".product");
  const host = product.querySelector(".model");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const connection = navigator.connection;
  const still = () => reduced.matches || Boolean(connection?.saveData);
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  let targetX = 0,
    targetY = 0,
    x = 0,
    y = 0;
  let frame = 0,
    visible = true,
    interacted = false;
  let model = null,
    attempted = false,
    revision = 0;
  let yaw = 0,
    roll = 0;

  function release() {
    revision++;
    product.classList.remove("in-3d");
    model?.dispose();
    model = null;
    attempted = false;
  }
  async function loadModel() {
    attempted = true;
    const version = revision;
    try {
      const { createStage } = await import("../stage3d.js");
      if (version !== revision || still()) return;
      if (!visible || document.hidden) {
        attempted = false;
        return;
      }
      model = createStage({
        cigars: [record],
        reduced: true,
        textureForRank: photo,
        onTextureReady() {
          requestAnimationFrame(() =>
            requestAnimationFrame(() => {
              if (revision === version) product.classList.add("in-3d");
            })
          );
        }
      });
      model.setViewer(record.rank);
      model.setHost("collection", host);
      model.setViewPose(yaw, roll);
      host.querySelector("canvas").addEventListener(
        "webglcontextlost",
        () => {
          if (version !== revision) return;
          release();
          attempted = true;
        },
        { once: true }
      );
    } catch {
      if (version === revision) {
        release();
        attempted = true;
      }
    }
  }
  function paint() {
    frame = 0;
    if (!visible || still() || document.hidden) return;
    const box = card.getBoundingClientRect();
    if (box.bottom <= 0 || box.top >= innerHeight) return;
    x += (targetX - x) * 0.18;
    y += (targetY - y) * 0.18;
    const walk = clamp(scrollY / Math.max(1, scrollY + box.bottom), 0, 1);
    const set = (name, value, unit) => studio.style.setProperty(name, value.toFixed(3) + unit);
    set("--travel-x", x * 11 + walk * 12, "px");
    set("--travel-y", y * 5 + walk * Math.min(66, box.height * 0.16), "px");
    set("--tilt", -17 + walk * 12 + x * 3, "deg");
    set("--zoom", 1 + walk * 0.045, "");
    set("--depth", -walk * 33 - y * 4, "px");
    set("--sweep", -walk * 64 - x * 17, "px");
    yaw = x * 0.29 + Math.sin(walk * Math.PI) * 0.38;
    roll = -0.07 + y * 0.32 + walk * 0.41;
    model?.setViewPose(yaw, roll);
    if (interacted && !attempted) loadModel();
    if (Math.abs(targetX - x) + Math.abs(targetY - y) > 0.003) queue();
  }
  function queue() {
    if (!frame && visible && !still()) frame = requestAnimationFrame(paint);
  }
  card.addEventListener(
    "pointermove",
    (event) => {
      if (event.pointerType === "touch" || still()) return;
      const box = card.getBoundingClientRect();
      targetX = clamp(((event.clientX - box.left) * 2) / box.width - 1, -1, 1);
      targetY = clamp(((event.clientY - box.top) * 2) / box.height - 1, -1, 1);
      interacted = true;
      queue();
    },
    { passive: true }
  );
  card.addEventListener("pointerleave", () => {
    targetX = targetY = 0;
    queue();
  });
  window.addEventListener(
    "scroll",
    () => {
      if (visible && scrollY > 6) interacted = true;
      queue();
    },
    { passive: true }
  );
  window.addEventListener("resize", queue, { passive: true });
  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      queue();
    });
    observer.observe(card);
  }
  function preference() {
    if (still()) {
      cancelAnimationFrame(frame);
      frame = targetX = targetY = x = y = 0;
      interacted = false;
      release();
      studio.removeAttribute("style");
    } else queue();
  }
  reduced.addEventListener("change", preference);
  connection?.addEventListener("change", preference);
  window.addEventListener("pagehide", () => {
    cancelAnimationFrame(frame);
    frame = 0;
    release();
  });
  window.addEventListener("pageshow", queue);
  preference();
}
