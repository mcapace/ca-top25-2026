import {
  days,
  records,
  dayOf,
  profile,
  band,
  completed,
  released,
  readPreview,
  pad
} from "../passage/catalog.js";
import { esc } from "../passage/html.js";
import { bandMask } from "../edition/band-mask.js";
import { mountDisplayCase } from "./display.js";

const $ = (id) => document.getElementById(id);
const preview = readPreview();
const archive = completed(preview);
const ranks = archive
  ? [...records.keys()].sort((a, b) => a - b)
  : days.filter((_, i) => released(i, preview)).flatMap((day) => day.ranks);
const featured = archive ? ranks[0] : days[preview]?.ranks[0];
const root = new URL("../", import.meta.url);
const photo = (rank) => new URL(profile(rank), root).href;
const bandPhoto = (rank) => new URL(band(rank), root).href;
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const scrollEffect = () => (reduced.matches || navigator.connection?.saveData ? "instant" : "smooth");
const entries = new Map();
const week = $("week");
const search = $("search");
let displayCase;

function feature() {
  if (preview !== null) {
    const release = days[preview];
    $("leadText").textContent = release
      ? `${release.name}’s release, December ${release.date}, 2026. Preview the countdown with our published 2025 cigars, scores and reviews.`
      : "The countdown starts December 21, 2026. Preview the five release days with our published 2025 collection.";
    $("loungeLink").href = "../?day=" + (release?.id || "before");
    $("releaseStatus").hidden = false;
    $("releaseStatus").textContent = `${ranks.length} of 25 released`;
  }
  if (!featured) {
    $("exploreLabel").textContent = "View release week";
    $("explore").querySelector(".arrow").classList.replace("down", "diagonal");
    $("explore").href = "#week";
    $("explore").setAttribute("data-week", "");
    return `<button type="button" class="plate sealed-plate" data-week aria-label="View the December release schedule">
      <span class="studio" aria-hidden="true"><span class="still-life"><span class="stone"></span></span></span>
      <span class="plate-caption"><time class="plate-number" datetime="2026-12-21">Dec <b>21</b></time>
        <span class="caption-name"><strong>Monday’s reveal</strong><small>Nos. 10, 9 and 8</small></span><span class="arrow diagonal" aria-hidden="true"></span></span></button>`;
  }
  const neighbor = (
    side
  ) => `<button type="button" class="case-piece nearby" data-step="${side}" tabindex="-1">
    <span class="specimen"><img alt="" width="1400" height="350" decoding="async" draggable="false"></span></button>`;
  return `<div class="plate display-case" role="region" aria-roledescription="carousel" aria-label="Released cigars on display">
    <div class="studio"><div class="still-life"><span class="stone" aria-hidden="true"></span>
      ${neighbor(-1)}${neighbor(1)}
      <a class="case-piece mount" id="featureLink" data-read draggable="false">
        <span class="specimen product"><img alt="" width="1600" height="400" fetchpriority="high" decoding="async" draggable="false"><span class="model" aria-hidden="true"></span></span>
      </a>
    </div></div>
    <a class="plate-caption" data-read tabindex="-1"><span class="plate-number">No. <b></b></span>
      <span class="caption-name"><strong></strong><small></small></span><span class="feature-score"></span></a>
    <div class="case-controls" role="group" aria-label="Browse the display">
      <button type="button" data-step="-1" aria-label="Previous cigar"><span class="arrow left" aria-hidden="true"></span></button>
      <span class="case-position" aria-hidden="true"></span>
      <button type="button" data-step="1" aria-label="Next cigar"><span class="arrow" aria-hidden="true"></span></button>
    </div>
    <span class="sr" role="status" aria-live="polite" aria-atomic="true"></span>
  </div>`;
}

function row(c) {
  const name = esc(c.name);
  const width = Math.min(100, Math.max(66, ((c.len || 6) / 7.5) * 100)).toFixed(1);
  return `<li class="entry" id="cigar-${c.rank}" value="${c.rank}">
    <h3><button type="button" class="rank-toggle row-grid" id="toggle-${c.rank}" aria-expanded="false" aria-controls="review-${c.rank}" aria-label="Review of No. ${c.rank}, ${name}, score ${c.score}">
      <span class="rank">${pad(c.rank)}</span><span class="photo-cell"><img src="${photo(c.rank)}" alt="" width="1400" height="350" loading="lazy" decoding="async" style="--length:${width}%"></span>
      <span class="identity"><strong>${name}</strong></span><span class="origin">${esc(c.country)}</span>
      <span class="row-score">${c.score}</span><span class="expand" aria-hidden="true"></span>
    </button></h3>
    <div class="drawer" id="review-${c.rank}" inert aria-hidden="true"><div class="drawer-inner"></div></div>
  </li>`;
}

function review(c) {
  const paragraphs = c.note
    .flatMap((p) => p.split(/\n\s*\n/))
    .map((p) => p.trim())
    .filter(Boolean);
  const facts = [
    ["Origin", c.country],
    ["Strength", c.strength],
    ["Length", c.len && c.len + " in."],
    ["Ring gauge", c.ring],
    ["Wrapper", c.wrapper],
    ["Binder", c.binder],
    ["Filler", c.filler],
    ["Made by", c.maker],
    ["2025 price", c.price == null ? null : (c.cur || "$") + Number(c.price).toFixed(2)]
  ];
  return `<article class="review" aria-label="${esc(c.name)} review">
    <div class="reading"><h4>The review</h4>
      ${c.flavors?.length ? `<div class="flavors"><b>Tasting notes</b><ul>${c.flavors.map((f) => `<li>${esc(f)}</li>`).join("")}</ul></div>` : ""}
      <div class="story">${paragraphs.map((p) => `<p>${esc(p)}</p>`).join("")}</div>
    </div>
    <aside class="spec" aria-label="Cigar specifications">
      <figure class="band-portrait"><img src="${bandPhoto(c.rank)}" alt="Detail of the ${esc(c.name)} band" style="clip-path:${bandMask(c.rank)}" width="520" height="520" loading="lazy"></figure>
      <dl class="facts">${facts
        .filter(([, v]) => v != null && v !== "")
        .map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`)
        .join("")}</dl>
    </aside>
  </article>`;
}

function setOpen(rank, open) {
  const item = entries.get(rank);
  if (!item || item.classList.contains("open") === open) return;
  const drawer = item.querySelector(".drawer");
  const inner = drawer.firstElementChild;
  if (open && !inner.firstElementChild) inner.innerHTML = review(records.get(rank));
  item.classList.toggle("open", open);
  item.querySelector("button").setAttribute("aria-expanded", String(open));
  drawer.inert = !open;
  drawer.setAttribute("aria-hidden", String(!open));
}

const fold = (s) =>
  String(s)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
function filter() {
  const term = fold(search.value);
  const byRank = term.match(/^(?:no\.?\s*|#)?(\d+)$/);
  let count = 0;
  for (const [rank, item] of entries) {
    const c = records.get(rank);
    const match = byRank ? Number(byRank[1]) === rank : fold(c.name + " " + c.country).includes(term);
    item.hidden = !match;
    if (match) count++;
  }
  $("columns").hidden = !count;
  $("searchLabel").hidden = !ranks.length;
  $("empty").hidden = count > 0;
  $("empty").textContent = ranks.length
    ? "No released cigars match your search."
    : "The first three rankings open Monday, December 21.";
  $("resultsStatus").textContent = term ? `${count} ${count === 1 ? "cigar" : "cigars"} found.` : "";
}

function snapshot() {
  return {
    expanded: ranks.filter((rank) => entries.get(rank).classList.contains("open")),
    query: search.value,
    cover: displayCase?.rank(),
    top: window.scrollY,
    focus: document.activeElement?.id
  };
}
function saveLocation() {
  history.replaceState({ collection: snapshot() }, "");
}
function goToEntry(rank, behavior) {
  const item = entries.get(rank);
  item.querySelector("button").focus({ preventScroll: true });
  item.scrollIntoView({ block: "start", behavior });
}
function goToSection(section, behavior) {
  if (section === "top") {
    document.querySelector(".brand").focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior });
  } else {
    $("ranksTitle").focus({ preventScroll: true });
    $("rankings").scrollIntoView({ block: "start", behavior });
  }
}
function changeReview(rank, fromCover = false) {
  const item = entries.get(rank);
  if (!item) return;
  saveLocation();
  if (fromCover && item.hidden) {
    search.value = "";
    filter();
  }
  $("routeMessage").hidden = true;
  const open = fromCover || !item.classList.contains("open");
  setOpen(rank, open);
  const state = snapshot();
  if (fromCover) state.destination = rank;
  const selected = open ? rank : state.expanded.filter((n) => !entries.get(n).hidden).at(-1);
  const hash = selected ? "#cigar-" + selected : "#rankings";
  if (location.hash !== hash) history.pushState({ collection: state }, "", hash);
  else history.replaceState({ collection: state }, "");
  if (fromCover) goToEntry(rank, scrollEffect());
}

function followAddress() {
  const match = location.hash.match(/^#cigar-(\d+)$/);
  if (!match) return;
  const rank = Number(match[1]);
  if (!entries.has(rank)) {
    const day = days[dayOf(rank)];
    $("routeMessage").textContent = day
      ? `No. ${rank} opens ${day.name}, December ${day.date}.`
      : "This rank is outside the Top 25.";
    $("routeMessage").hidden = false;
    history.replaceState(null, "", "#rankings");
    $("rankings").scrollIntoView({ behavior: "instant" });
    return;
  }
  if (entries.get(rank).hidden) {
    search.value = "";
    filter();
  }
  setOpen(rank, true);
  goToEntry(rank, "instant");
}

$("spotlight").innerHTML = feature();
function updateMotionPreference() {
  const fluid = !reduced.matches && !navigator.connection?.saveData;
  document.body.classList.toggle("fluid", fluid);
  if (!fluid) document.body.classList.remove("arriving");
}
updateMotionPreference();
if (document.body.classList.contains("fluid") && !location.hash) document.body.classList.add("arriving");
reduced.addEventListener("change", updateMotionPreference);
navigator.connection?.addEventListener("change", updateMotionPreference);
$("list").innerHTML = ranks.map((rank) => row(records.get(rank))).join("");
for (const rank of ranks) entries.set(rank, $("cigar-" + rank));
$("weekDays").innerHTML = days
  .map(
    (
      day,
      i
    ) => `<li><a href="?day=${day.id}" aria-label="Preview ${day.name}, December ${day.date}, ${day.range}" ${i === preview ? 'aria-current="true"' : ""}>
  <span><strong>${day.name}</strong><time datetime="2026-12-${day.date}">December ${day.date}</time></span>
  <span class="ranks">${day.range.replace(/^Nos\. /, "")}</span><span class="arrow diagonal" aria-hidden="true"></span></a></li>`
  )
  .join("");

search.addEventListener("input", () => {
  $("routeMessage").hidden = true;
  filter();
});
$("list").addEventListener("click", (event) => {
  const button = event.target.closest(".rank-toggle");
  if (button) changeReview(Number(button.closest("li").value));
});
if (featured) {
  displayCase = mountDisplayCase($("spotlight").firstElementChild, ranks, featured, photo, (rank) =>
    changeReview(rank, true)
  );
}
document.addEventListener("click", (event) => {
  if (event.target.closest("[data-week]")) {
    event.preventDefault();
    week.showModal();
    return;
  }
  const link = event.target.closest('a[href="#rankings"], a[href="#top"]');
  if (!link || event.button || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
  event.preventDefault();
  saveLocation();
  const section = link.hash.slice(1);
  const state = { collection: { ...snapshot(), section } };
  if (location.hash === link.hash) history.replaceState(state, "", link.hash);
  else history.pushState(state, "", link.hash);
  goToSection(section, link.classList.contains("skip") ? "instant" : scrollEffect());
});
week.addEventListener("click", (event) => {
  if (event.target !== week) return;
  const r = week.getBoundingClientRect();
  if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom)
    week.close();
});

window.addEventListener("popstate", (event) => {
  const state = event.state?.collection;
  $("routeMessage").hidden = true;
  if (!state) {
    followAddress();
    return;
  }
  $("list").classList.add("restoring");
  displayCase?.restore(state.cover);
  for (const rank of ranks) setOpen(rank, state.expanded.includes(rank));
  search.value = state.query;
  filter();
  $("list").getBoundingClientRect();
  $("list").classList.remove("restoring");
  if (state.destination && entries.has(state.destination)) goToEntry(state.destination, "instant");
  else if (state.section) goToSection(state.section, "instant");
  else {
    document.getElementById(state.focus)?.focus({ preventScroll: true });
    window.scrollTo({ top: state.top, behavior: "instant" });
  }
});
filter();
followAddress();
