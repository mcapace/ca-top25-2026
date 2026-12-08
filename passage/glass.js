// Move the reflected light across the glass under a mouse or trackpad.
// Touch feedback, keyboard focus and navigation work without this enhancement.
export function lightGlass() {
  const fine = matchMedia("(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)");
  const selector = ".glass-action:not(:disabled),.gallery-tile";
  let surface = null,
    frame = 0,
    x = 0,
    y = 0;

  function clearLight() {
    if (!surface) return;
    for (const prop of ["--glint-x", "--glint-y", "--tilt-x", "--tilt-y"]) surface.style.removeProperty(prop);
    surface.removeAttribute("data-lit");
    surface = null;
  }

  function paint() {
    frame = 0;
    if (!surface?.isConnected) return;
    const rect = surface.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const u = Math.max(0, Math.min(1, (x - rect.left) / rect.width));
    const v = Math.max(0, Math.min(1, (y - rect.top) / rect.height));
    surface.style.setProperty("--glint-x", (u * 100).toFixed(1) + "%");
    surface.style.setProperty("--glint-y", (v * 100).toFixed(1) + "%");
    surface.style.setProperty("--tilt-x", ((0.5 - v) * 4.2).toFixed(2) + "deg");
    surface.style.setProperty("--tilt-y", ((u - 0.5) * 3.6).toFixed(2) + "deg");
    surface.dataset.lit = "";
  }

  document.addEventListener(
    "pointermove",
    (e) => {
      if (!fine.matches || e.pointerType === "touch") return;
      const next = e.target.closest(selector);
      if (next !== surface) {
        clearLight();
        surface = next;
      }
      if (!surface) return;
      x = e.clientX;
      y = e.clientY;
      if (!frame) frame = requestAnimationFrame(paint);
    },
    { passive: true }
  );
  document.addEventListener(
    "pointerout",
    (e) => {
      if (surface && !surface.contains(e.relatedTarget)) clearLight();
    },
    { passive: true }
  );
  window.addEventListener("blur", clearLight);
  fine.addEventListener("change", clearLight);
}
