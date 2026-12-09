import { days, dayOf, records, pad } from "../passage/catalog.js";
import { lightPhotograph } from "./motion.js";

// Accent colors from the published band photographs, in rank order.
const bandLights = [
  "#b38458",
  "#caa735",
  "#737e89",
  "#b64830",
  "#846477",
  "#48ab93",
  "#a2a16d",
  "#cb5149",
  "#a04d44",
  "#a29b61",
  "#c08e87",
  "#bc9d49",
  "#a64464",
  "#469b98",
  "#9aa9ad",
  "#5886aa",
  "#9a9ba1",
  "#bd7940",
  "#8e6d51",
  "#9a896e",
  "#789398",
  "#a08759",
  "#bd7253",
  "#c49a67",
  "#b6b453"
];

export function mountDisplayCase(root, ranks, featured, photo, read) {
  const studio = root.querySelector(".studio");
  const pieces = [...studio.querySelectorAll(".case-piece")];
  const caption = root.querySelector(".plate-caption");
  const readingLinks = root.querySelectorAll("[data-read]");
  const position = root.querySelector(".case-position");
  const announcement = root.querySelector('[role="status"]');
  const cover = root.closest(".lead");
  const turnModel = lightPhotograph(
    root,
    ranks.map((n) => records.get(n)),
    featured,
    photo
  );
  const wrap = (n) => (n + ranks.length) % ranks.length;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let index = ranks.indexOf(featured);
  function cancelMotion() {
    if (!reduced.matches && !navigator.connection?.saveData) return;
    for (const item of root.querySelectorAll(".specimen, .caption-name")) {
      item.getAnimations?.().forEach((animation) => animation.cancel());
    }
    root.style.removeProperty("--pull");
  }
  reduced.addEventListener("change", cancelMotion);
  navigator.connection?.addEventListener("change", cancelMotion);

  function paint(next, direction = 0) {
    const animate =
      direction &&
      document.body.classList.contains("fluid") &&
      typeof studio.animate === "function" &&
      typeof DOMMatrixReadOnly === "function";
    const before = new Map();
    for (const piece of pieces) {
      const specimen = piece.firstElementChild;
      if (animate) before.set(piece.dataset.rank, specimen.getBoundingClientRect());
      specimen.getAnimations?.().forEach((a) => a.cancel());
    }
    root.style.removeProperty("--pull");
    index = next;
    const cigar = records.get(ranks[index]);
    for (const piece of pieces) {
      const offset = Number(piece.dataset.step || 0);
      const rank = ranks[wrap(index + offset)];
      const target = records.get(rank);
      piece.dataset.rank = rank;
      const img = piece.querySelector("img");
      const src = photo(rank);
      if (img.src !== src) img.src = src;
      if (offset) piece.setAttribute("aria-label", `Show No. ${rank}, ${target.name}`);
    }
    for (const link of readingLinks) {
      link.href = "#cigar-" + cigar.rank;
      link.setAttribute("aria-label", `Read the review of No. ${cigar.rank}, ${cigar.name}`);
    }
    caption.querySelector(".plate-number b").textContent = pad(cigar.rank);
    caption.querySelector(".caption-name strong").textContent = cigar.name;
    let details = [cigar.country, cigar.strength];
    if (cigar.rank === 1) details = ["2025 Cigar of the Year", cigar.country];
    else if (ranks.length < records.size)
      details = [days[dayOf(cigar.rank)].name + "’s release", cigar.country];
    caption.querySelector(".caption-name small").textContent = details.filter(Boolean).join(" · ");
    const score = caption.querySelector(".feature-score");
    score.textContent = cigar.score;
    score.setAttribute("aria-label", "Score " + cigar.score);
    position.textContent = pad(index + 1) + " / " + pad(ranks.length);
    cover.style.setProperty("--case-light", bandLights[cigar.rank - 1]);
    turnModel(cigar.rank, direction);
    if (direction)
      announcement.textContent = `Cigar ${index + 1} of ${ranks.length}. No. ${cigar.rank}, ${cigar.name}. Score ${cigar.score}.`;
    if (!animate) return;

    // Start each cigar at the place where its own photograph last appeared.
    // Reading live bounds also keeps rapid changes continuous during a transition.
    for (const piece of pieces) {
      const specimen = piece.firstElementChild;
      const from = before.get(piece.dataset.rank);
      const to = specimen.getBoundingClientRect();
      const dx = from ? from.x + from.width / 2 - to.x - to.width / 2 : direction * to.width * 0.45;
      const dy = from ? from.y + from.height / 2 - to.y - to.height / 2 : -8;
      const scale = from && to.width ? from.width / to.width : 0.85;
      const matrix = getComputedStyle(piece).transform;
      const m = new DOMMatrixReadOnly(matrix === "none" ? undefined : matrix);
      const angle = Math.atan2(m.b, m.a);
      const x = dx * Math.cos(angle) + dy * Math.sin(angle);
      const y = -dx * Math.sin(angle) + dy * Math.cos(angle);
      specimen.animate(
        [
          { transform: `translate(${x}px, ${y}px) scale(${scale})`, opacity: from ? 1 : 0.15 },
          { transform: "none", opacity: 1 }
        ],
        { duration: 540, easing: "cubic-bezier(.22,.72,.2,1)" }
      );
    }
    caption.querySelector(".caption-name").animate(
      [
        { transform: `translateX(${direction * 12}px)`, opacity: 0.45 },
        { transform: "none", opacity: 1 }
      ],
      { duration: 330, easing: "ease-out" }
    );
  }

  const step = (direction) => paint(wrap(index + direction), direction);
  root.addEventListener("click", (event) => {
    const button = event.target.closest("[data-step]");
    if (button) {
      step(Number(button.dataset.step));
      return;
    }
    if (
      !event.target.closest("[data-read]") ||
      event.button ||
      event.metaKey ||
      event.ctrlKey ||
      event.altKey ||
      event.shiftKey
    )
      return;
    event.preventDefault();
    read(ranks[index]);
  });
  root.addEventListener("keydown", (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    step(event.key === "ArrowLeft" ? -1 : 1);
  });

  // Native vertical scrolling and pinch zoom stay available across the entire case.
  let drag = null;
  let suppressClick = false;
  studio.addEventListener("pointerdown", (event) => {
    if (!event.isPrimary || event.button !== 0) return;
    suppressClick = false;
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, sliding: false };
  });
  studio.addEventListener("pointermove", (event) => {
    if (drag?.id !== event.pointerId) return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    if (!drag.sliding) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 8) return;
      if (Math.abs(dx) < Math.abs(dy) * 1.15) {
        drag = null;
        return;
      }
      drag.sliding = true;
      studio.setPointerCapture(drag.id);
    }
    if (document.body.classList.contains("fluid")) {
      root.style.setProperty("--pull", Math.max(-42, Math.min(42, dx * 0.3)) + "px");
    }
  });
  window.addEventListener("pointerup", (event) => {
    if (drag?.id !== event.pointerId) return;
    const dx = event.clientX - drag.x;
    suppressClick = drag.sliding;
    if (drag.sliding && Math.abs(dx) >= Math.min(50, studio.clientWidth * 0.1)) step(dx < 0 ? 1 : -1);
    root.style.removeProperty("--pull");
    drag = null;
  });
  studio.addEventListener("pointercancel", () => {
    drag = null;
    root.style.removeProperty("--pull");
  });
  studio.addEventListener(
    "click",
    (event) => {
      if (!suppressClick || !event.detail) return;
      event.preventDefault();
      event.stopPropagation();
      suppressClick = false;
    },
    true
  );

  let wheelTotal = 0,
    wheelTimer = 0,
    wheelDirection = 0,
    wheelSpent = false;
  studio.addEventListener(
    "wheel",
    (event) => {
      if (event.ctrlKey) return;
      const dx = event.deltaX || (event.shiftKey ? event.deltaY : 0);
      if (!dx || (!event.shiftKey && Math.abs(dx) <= Math.abs(event.deltaY) * 1.15)) return;
      event.preventDefault();
      const direction = Math.sign(dx);
      if (direction !== wheelDirection) {
        wheelTotal = 0;
        wheelSpent = false;
      }
      wheelDirection = direction;
      wheelTotal +=
        Math.abs(dx) * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? studio.clientWidth : 1);
      clearTimeout(wheelTimer);
      wheelTimer = setTimeout(() => {
        wheelTotal = 0;
        wheelSpent = false;
      }, 175);
      if (!wheelSpent && wheelTotal >= 35) {
        wheelSpent = true;
        step(direction);
      }
    },
    { passive: false }
  );

  paint(index);
  return {
    rank: () => ranks[index],
    restore(rank) {
      const next = ranks.indexOf(rank);
      if (next >= 0 && next !== index) paint(next);
    }
  };
}
