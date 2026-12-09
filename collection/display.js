import { records, pad } from "../passage/catalog.js";
import { lightPhotograph } from "./motion.js";

// Studio lighting for each published cigar, in rank order.
const bandLights = [
  "#8b8099",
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

export const bandLight = (rank) => bandLights[rank - 1] || "#84746a";

const multiwordBrands = [
  "Fuente Fuente OpusX",
  "La Flor Dominicana",
  "La Aroma de Cuba",
  "Aging Room",
  "Gellis Family",
  "Liga Privada",
  "Rocky Patel",
  "Sancho Panza",
  "Ferio Tego",
  "La Aurora"
];
const brandName = (cigar) =>
  cigar.brand ||
  multiwordBrands.find((name) => cigar.name.startsWith(name + " ")) ||
  cigar.name.split(" ")[0];

export function mountDisplayCase(root, ranks, featured, photo, read, onOrigin) {
  const studio = root.querySelector(".studio");
  const pieces = [...studio.querySelectorAll(".case-piece")];
  const caption = root.querySelector(".plate-caption");
  const readingLinks = root.querySelectorAll("[data-read]");
  const position = root.querySelector(".case-position");
  const announcement = root.querySelector('[role="status"]');
  const cover = root.closest(".lead");
  const word = root.querySelector(".field-word");
  const textMeasure = document.createElement("canvas").getContext("2d");
  const filters = root.querySelector(".case-filters");
  const stepper = root.querySelector(".case-controls");
  const showModel = lightPhotograph(
    root,
    ranks.map((n) => records.get(n)),
    featured,
    photo
  );
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const finePointer = matchMedia("(hover: hover) and (pointer: fine)");
  const counts = new Map();
  for (const rank of ranks) {
    const country = records.get(rank).country;
    counts.set(country, (counts.get(country) || 0) + 1);
  }
  const origins = [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  for (const [country, count] of [["", ranks.length], ...origins]) {
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.origin = country;
    button.append(country || "All");
    const total = document.createElement("span");
    total.textContent = count;
    button.append(total);
    button.setAttribute("aria-label", `${country || "All released cigars"}, ${count}`);
    filters.append(button);
  }
  let group = "",
    pool = ranks,
    index = ranks.indexOf(featured);

  function fitWord() {
    if (!textMeasure) return;
    const style = getComputedStyle(word);
    textMeasure.font = `${style.fontWeight} 100px ${style.fontFamily}`;
    const em =
      textMeasure.measureText(word.textContent).width / 100 -
      0.042 * Math.max(0, word.textContent.length - 1);
    word.style.setProperty("--word-em", Math.max(1, em).toFixed(3));
  }
  document.fonts?.ready.then(fitWord);

  function cancelMotion() {
    if (!reduced.matches && !navigator.connection?.saveData) return;
    for (const item of root.querySelectorAll(".specimen, .caption-name, .field-word")) {
      item.getAnimations?.().forEach((animation) => animation.cancel());
    }
    root.style.removeProperty("--pull");
  }
  reduced.addEventListener("change", cancelMotion);
  navigator.connection?.addEventListener("change", cancelMotion);

  function paint(next, direction = 0) {
    const animate =
      direction && document.body.classList.contains("fluid") && typeof studio.animate === "function";
    const before = new Map();
    for (const piece of pieces) {
      const specimen = piece.firstElementChild;
      if (animate && !piece.hidden) before.set(piece.dataset.rank, specimen.getBoundingClientRect());
      specimen.getAnimations?.().forEach((animation) => animation.cancel());
    }
    root.style.removeProperty("--pull");
    index = next;
    const cigar = records.get(pool[index]);
    for (const piece of pieces) {
      const offset = Number(piece.dataset.offset || 0);
      const rank = pool[index + offset];
      piece.hidden = rank === undefined;
      if (piece.hidden) {
        delete piece.dataset.rank;
        continue;
      }
      piece.dataset.rank = rank;
      const img = piece.querySelector("img");
      const src = photo(rank);
      if (img.src !== src) img.src = src;
      if (offset) piece.setAttribute("aria-label", `Show No. ${rank}, ${records.get(rank).name}`);
    }
    for (const link of readingLinks) {
      link.href = "#cigar-" + cigar.rank;
      link.setAttribute("aria-label", `Read review of No. ${cigar.rank}, ${cigar.name}`);
    }
    const brand = brandName(cigar).toLocaleUpperCase();
    const wordChanged = word.textContent !== brand;
    if (wordChanged) {
      word.textContent = brand;
      fitWord();
    }
    caption.querySelector(".plate-number b").textContent = pad(cigar.rank);
    caption.querySelector(".caption-name strong").textContent = cigar.name;
    caption.querySelector(".caption-origin").textContent = cigar.country;
    caption.querySelector(".feature-score").textContent = cigar.score;
    position.textContent = pad(index + 1) + " / " + pad(pool.length);
    cover.style.setProperty("--case-light", bandLight(cigar.rank));
    stepper.hidden = pool.length < 2;
    showModel(cigar.rank);
    if (direction)
      announcement.textContent = `Cigar ${index + 1} of ${pool.length}. No. ${cigar.rank}, ${cigar.name}. Score ${cigar.score}.`;
    if (!animate) return;

    // Travel between the screen positions of the photographs. The photographed
    // pose lives inside this wrapper and stays the same for the entire move.
    for (const piece of pieces) {
      if (piece.hidden) continue;
      const specimen = piece.firstElementChild;
      const from = before.get(piece.dataset.rank);
      const to = specimen.getBoundingClientRect();
      if (!to.width) continue;
      const x = from?.width ? from.x + from.width / 2 - to.x - to.width / 2 : direction * to.width * 0.65;
      const y = from?.width ? from.y + from.height / 2 - to.y - to.height / 2 : 0;
      const scale = from?.width ? from.width / to.width : 0.82;
      specimen.animate(
        [
          { transform: `translate(${x}px, ${y}px) scale(${scale})`, opacity: from?.width ? 1 : 0 },
          { transform: "none", opacity: 1 }
        ],
        { duration: 560, easing: "cubic-bezier(.2,.73,.18,1)" }
      );
    }
    const movingLabels = [caption.querySelector(".caption-name")];
    if (wordChanged) movingLabels.push(word);
    for (const label of movingLabels) {
      label.getAnimations?.().forEach((animation) => animation.cancel());
      label.animate(
        [
          { translate: `${direction * 14}px 0`, opacity: 0.2 },
          { translate: "0 0", opacity: 1 }
        ],
        { duration: 370, easing: "ease-out" }
      );
    }
  }

  function setOrigin(country, rank = pool[index], direction = 0) {
    group = counts.has(country) ? country : "";
    pool = group ? ranks.filter((n) => records.get(n).country === group) : ranks;
    for (const button of filters.children)
      button.setAttribute("aria-pressed", String(button.dataset.origin === group));
    paint(Math.max(0, pool.indexOf(rank)), direction);
    onOrigin(group);
  }
  function step(direction) {
    if (pool.length > 1) paint((index + direction + pool.length) % pool.length, Math.sign(direction));
  }
  root.addEventListener("click", (event) => {
    const filter = event.target.closest("[data-origin]");
    if (filter) {
      if (group !== filter.dataset.origin) setOrigin(filter.dataset.origin, pool[index], 1);
      return;
    }
    const button = event.target.closest("[data-step], [data-offset]");
    if (button) {
      step(Number(button.dataset.step || button.dataset.offset));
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
    read(pool[index]);
  });
  document.addEventListener("keydown", (event) => {
    if (
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey ||
      document.querySelector("dialog[open]")
    )
      return;
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    if (
      !root.contains(event.target) &&
      (event.target !== document.body || root.getBoundingClientRect().bottom < innerHeight / 2)
    )
      return;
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
      if (pool.length < 2) return;
      const horizontal = Math.abs(event.deltaX) > Math.abs(event.deltaY) * 1.15 || event.shiftKey;
      const delta = horizontal ? event.deltaX || event.deltaY : event.deltaY;
      if (!delta) return;
      if (!horizontal) {
        const track = root.querySelector(".photo-track").getBoundingClientRect();
        const middle = track.top + track.height / 2;
        if (
          !finePointer.matches ||
          Math.abs(event.clientY - middle) > Math.min(120, studio.clientHeight * 0.16)
        )
          return;
        if ((index === 0 && delta < 0) || (index === pool.length - 1 && delta > 0)) return;
      }
      event.preventDefault();
      const direction = Math.sign(delta);
      if (direction !== wheelDirection) {
        wheelTotal = 0;
        wheelSpent = false;
      }
      wheelDirection = direction;
      wheelTotal +=
        Math.abs(delta) * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? studio.clientWidth : 1);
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

  setOrigin("", featured);
  return {
    rank: () => pool[index],
    setOrigin,
    restore(country, rank) {
      if (country !== group || (rank && rank !== pool[index])) setOrigin(country, rank);
    }
  };
}
