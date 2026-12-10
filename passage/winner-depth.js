// Coordinates come from the same shelf and reading layout that the browser paints.
const unit = (n) => Math.max(0, Math.min(1, n));
function ease(start, end, value) {
  const t = unit((value - start) / (end - start));
  return t * t * (3 - 2 * t);
}
const px = (n) => n.toFixed(2) + "px";

export function enableWinnerDepth(panel, sequence, reduced) {
  const viewport = sequence.querySelector(".feature-viewport");
  const scene = viewport.querySelector(".feature-scene");
  const intro = sequence.querySelector(".feature-intro");
  const rest = sequence.querySelector(".flight-rest");
  const dock = sequence.querySelector(".feature-dock");
  const flight = sequence.querySelector(".feature-flight");
  const modelHost = flight.querySelector(".flight-model");
  const photo = flight.querySelector("img");
  const connection = navigator.connection;
  const still = () => reduced.matches || Boolean(connection?.saveData);
  let measures,
    frame = 0,
    previous = -1,
    dead = false;
  let model = null,
    modelStarted = false,
    generation = 0;
  let yaw = 0,
    pitch = 0;

  const canTilt = window.CA_TOP25.find((c) => c.rank === 1)?.relief !== false;
  function releaseModel() {
    generation++;
    flight.classList.remove("has-model");
    model?.dispose();
    model = null;
    modelStarted = false;
  }
  async function loadModel() {
    modelStarted = true;
    const version = generation;
    try {
      const { createStage } = await import("../stage3d.js");
      if (dead || version !== generation || still()) return;
      model = createStage({
        cigars: window.CA_TOP25,
        reduced: true,
        resolutionScale: Math.max(1, measures.scale),
        textureForRank: () => photo.currentSrc || photo.src,
        onTextureReady() {
          // Keep the transparent photograph visible until the textured mesh has painted.
          requestAnimationFrame(() =>
            requestAnimationFrame(() => {
              if (!dead && version === generation) flight.classList.add("has-model");
            })
          );
        }
      });
      model.setViewer(1);
      model.setHost("winner", modelHost);
      model.setViewPose(yaw, pitch);
      modelHost.querySelector("canvas").addEventListener(
        "webglcontextlost",
        () => {
          if (dead || version !== generation) return;
          releaseModel();
          modelStarted = true;
        },
        { once: true }
      );
    } catch {
      // The original photograph follows the same scroll path without WebGL.
      if (!dead && version === generation) {
        releaseModel();
        modelStarted = true;
      }
    }
  }
  function measure() {
    const header = panel.querySelector(".dialog-head").offsetHeight;
    sequence.style.setProperty("--feature-head", px(header));
    const a = rest.getBoundingClientRect(),
      b = dock.getBoundingClientRect();
    const height = scene.clientHeight;
    const travel = Math.max(1, sequence.offsetHeight - (b.height || height));
    measures = {
      height,
      intro: Math.max(1, Math.min(intro.offsetHeight, travel)),
      travel,
      dx: b.left + b.width / 2 - a.left - a.width / 2,
      dy: b.top + b.height / 2 - a.top - a.height / 2,
      scale: b.width / Math.max(1, a.width),
      strip: b.height
    };
    previous = -1;
  }
  function paint() {
    frame = 0;
    if (dead || still()) return;
    const m = measures;
    const scroll = Math.max(0, Math.min(panel.scrollTop, m.travel));
    if (scroll === previous) return;
    previous = scroll;
    const progress = unit(scroll / m.intro);
    const lift = ease(0, 0.89, progress);
    const story = ease(0.72 * m.intro, Math.max(m.travel, m.intro), scroll);
    const compact = m.strip > 0;
    const ink = 1 - (compact ? ease(0.22, 0.48, progress) : ease(0.26, 0.56, progress));
    const arc = Math.sin(lift * Math.PI);
    const scale = 1 + (m.scale - 1) * lift + 0.045 * story;
    const angle = -(compact ? 9 : 22) * lift - (compact ? 3 : 7) * story;
    const set = (name, value) => viewport.style.setProperty(name, value);
    sequence.classList.toggle("lifted", scroll > 2);
    sequence.style.setProperty("--note-ink", ease(0.38, 0.72, progress).toFixed(3));
    intro.style.opacity = ink.toFixed(3);
    intro.style.setProperty("--copy-lag", px(Math.min(scroll, m.intro * 0.4) * (compact ? 0.14 : 0.31)));
    intro.classList.toggle("faded", ink === 0);
    set("--flight-x", px(m.dx * lift - arc * (compact ? 7 : 28)));
    set(
      "--flight-y",
      px(m.dy * lift - arc * m.height * (compact ? 0.033 : 0.1) + story * (compact ? 1 : 10))
    );
    set("--flight-scale", scale.toFixed(4));
    set("--flight-angle", angle.toFixed(2) + "deg");
    set("--shadow-y", px(4 + lift * 13));
    set("--shadow-blur", px(3 + lift * 9));
    set("--case-x", px(lift * (compact ? -25 : 82)));
    set("--case-y", px(lift * m.height * 0.14));
    set("--case-z", px(-lift * 350));
    set("--case-angle", (lift * -14).toFixed(2) + "deg");
    set("--cabinet-opacity", (1 - ease(0.12, 0.69, progress)).toFixed(3));
    set("--studio", ease(0.02, 0.83, progress).toFixed(3));
    set("--lounge-x", px(-lift * 35));
    set("--lounge-y", px(-lift * 26));
    set("--velvet-y", (38 + lift * 3.5 + story * 4).toFixed(2) + "%");
    set("--viewport-cut", px(compact ? Math.min(scroll, m.height - m.strip) : 0));
    yaw = -0.045 * lift + 0.25 * arc + 0.24 * story;
    pitch = 0.04 - 0.12 * lift + 0.2 * story;
    model?.setViewPose(yaw, pitch);
    if (progress > 0.035 && !modelStarted && canTilt) loadModel();
  }
  function queue() {
    if (!dead && !still() && !frame) frame = requestAnimationFrame(paint);
  }
  function pageThrough(event) {
    if (
      !["PageUp", "PageDown"].includes(event.key) ||
      event.defaultPrevented ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey ||
      event.target.closest("input, select, textarea, [contenteditable]")
    )
      return;
    // Leave two lines of overlap below the pinned cigar when paging through the review.
    const visible = measures.height - (still() ? 0 : measures.strip);
    const step = visible - Math.min(64, visible * 0.12);
    event.preventDefault();
    panel.scrollBy({
      top: event.key === "PageDown" ? step : -step,
      behavior: still() ? "instant" : "smooth"
    });
  }
  function resize() {
    if (dead) return;
    measure();
    queue();
  }
  function preference() {
    sequence.classList.toggle("still", still());
    if (still()) {
      cancelAnimationFrame(frame);
      frame = 0;
      releaseModel();
      sequence.classList.remove("lifted");
      sequence.style.removeProperty("--note-ink");
      intro.removeAttribute("style");
      intro.classList.remove("faded");
      viewport.removeAttribute("style");
    }
    resize();
  }
  const sizes = new ResizeObserver(resize);
  for (const element of [panel, intro, scene, sequence, rest, dock, panel.querySelector(".dialog-head")])
    sizes.observe(element);
  panel.addEventListener("scroll", queue, { passive: true });
  panel.addEventListener("keydown", pageThrough);
  reduced.addEventListener("change", preference);
  connection?.addEventListener("change", preference);
  preference();
  return () => {
    dead = true;
    cancelAnimationFrame(frame);
    sizes.disconnect();
    panel.removeEventListener("scroll", queue);
    panel.removeEventListener("keydown", pageThrough);
    reduced.removeEventListener("change", preference);
    connection?.removeEventListener("change", preference);
    releaseModel();
  };
}
