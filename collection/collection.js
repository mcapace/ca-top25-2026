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
import { studioColor, mountDisplayCase } from "./display.js";
import { mountReview } from "./reader.js";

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
const wideRankings = matchMedia("(min-width: 800px)");
const scrollEffect = () => (reduced.matches || navigator.connection?.saveData ? "instant" : "smooth");
const entries = new Map();
const week = $("week");
const search = $("search");
history.scrollRestoration = "manual";
let displayCase;
let origin = "";
let galleryReady = false;
let currentRank = null;
let releaseReview = null;
let saveTimer = 0;
let routeVersion = 0;
let routeAddress = "";
const collectionTitle = document.title;

function feature() {
  if (preview !== null) {
    const release = days[preview];
    $("leadText").textContent = release
      ? `${release.name}’s release, December ${release.date}, 2026. Preview the countdown with our published 2025 cigars, scores and reviews.`
      : "The countdown starts December 14, 2026. Preview the five release days with our published 2025 collection.";
    $("loungeLink").href = "../?day=" + (release?.id || "before");
    $("releaseStatus").hidden = false;
    $("releaseStatus").textContent = `${ranks.length} of 25 released`;
  }
  if (!featured) {
    return `<div class="plate sealed-plate">
      <div class="studio"><span class="field-word" aria-hidden="true">Top 25</span>
        <time class="sealed-date" datetime="2026-12-14">Dec 14</time></div>
      <div class="case-foot"><div class="plate-caption"><strong class="sealed-name">Monday’s reveal</strong>
        <span class="caption-meta">Nos. 10, 9 and 8 · December 2026</span></div>
        <button type="button" class="discover" data-week>Release week <i class="chevron" aria-hidden="true"></i></button></div></div>`;
  }
  const neighbor = (
    offset
  ) => `<button type="button" class="case-piece nearby" data-offset="${offset}" tabindex="-1" hidden>
    <span class="specimen"><span class="photo-pose"><img alt="" width="1400" height="350" decoding="async" draggable="false"></span></span></button>`;
  return `<div class="plate display-case" role="region" aria-roledescription="carousel" aria-label="Released cigars on display">
    <div class="case-bar"><label class="origin-filter"><span class="origin-value" aria-hidden="true">All origins</span><i class="chevron" aria-hidden="true"></i>
      <select id="originSelect" aria-label="Filter by origin"></select></label>
      <span class="case-position" aria-hidden="true"></span></div>
    <div class="studio"><span class="field-word" aria-hidden="true"></span>
      <div class="photo-track">${[-2, -1, 1, 2].map(neighbor).join("")}
        <a class="case-piece mount" id="featureLink" data-read draggable="false">
          <span class="specimen"><span class="photo-pose product"><img alt="" width="1600" height="400" fetchpriority="high" decoding="async" draggable="false"><span class="model" aria-hidden="true"></span></span></span>
        </a></div>
    </div>
    <div class="case-foot">
      <a class="plate-caption" data-read tabindex="-1"><span class="plate-number"><small>No.</small><b></b></span>
        <span class="caption-name"><strong></strong></span>
        <span class="caption-meta"><span class="caption-origin"></span><span class="rating"><span>Score</span> <b class="feature-score"></b></span></span></a>
      <div class="case-controls" role="group" aria-label="Browse the display">
        <button type="button" data-step="-1" aria-label="Previous cigar"><i class="chevron prev" aria-hidden="true"></i></button>
        <span class="swipe-label" aria-hidden="true">Swipe to explore</span>
        <button type="button" data-step="1" aria-label="Next cigar"><i class="chevron" aria-hidden="true"></i></button>
      </div>
      <a class="discover" id="readReview" data-read>Read review <span class="action-arrow" aria-hidden="true"><i class="chevron"></i></span></a>
    </div><span class="sr" role="status" aria-live="polite" aria-atomic="true"></span></div>`;
}

function row(c) {
  const name = esc(c.name);
  const width = Math.min(100, Math.max(66, ((c.len || 6) / 7.5) * 100)).toFixed(1);
  const bandDetail =
    archive && c.rank <= 3 ? `;--band-detail:url('${bandPhoto(c.rank)}');--band-cut:${bandMask(c.rank)}` : "";
  return `<li class="entry" id="rank-${c.rank}" value="${c.rank}" style="--entry-light:${studioColor(c.rank)}${bandDetail}">
    <h3><a class="rank-link row-grid" id="rank-link-${c.rank}" href="#cigar-${c.rank}" aria-label="Read the review of No. ${c.rank}, ${name}, score ${c.score}">
      <span class="rank">${pad(c.rank)}</span><span class="photo-cell"><img src="${photo(c.rank)}" alt="" width="1400" height="350" loading="lazy" decoding="async" style="--length:${width}%"></span>
      <span class="identity"><strong>${name}</strong></span><span class="origin">${esc(c.country)}</span>
      <span class="row-score">${c.score}</span><span class="row-arrow" aria-hidden="true"><i class="chevron"></i></span>
    </a></h3></li>`;
}

function arrangeLeadingRanks() {
  if (!archive || !galleryReady) return;
  const limit = wideRankings.matches ? 3 : 1;
  const show = !origin && !search.value.trim();
  $("rankings").classList.toggle("with-features", show);
  for (const rank of [1, 2, 3]) entries.get(rank)?.classList.toggle("featured-rank", show && rank <= limit);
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
    item.hidden = !match || Boolean(origin && origin !== c.country);
    if (!item.hidden) count++;
  }
  $("clearOrigin").hidden = !origin;
  $("clearOrigin").textContent = origin + " ×";
  $("clearOrigin").setAttribute("aria-label", "Clear " + origin + " filter");
  $("columns").hidden = !count;
  $("searchLabel").hidden = !ranks.length;
  $("empty").hidden = count > 0;
  $("empty").textContent = ranks.length
    ? "No released cigars match your search."
    : "The first three rankings open Monday, December 14.";
  $("resultsStatus").textContent = term ? `${count} ${count === 1 ? "cigar" : "cigars"} found.` : "";
  arrangeLeadingRanks();
}

function ensureGallery() {
  if (galleryReady) return;
  galleryReady = true;
  $("spotlight").innerHTML = feature();
  $("list").innerHTML = ranks.map((rank) => row(records.get(rank))).join("");
  for (const rank of ranks) entries.set(rank, $("rank-" + rank));
  if (featured) {
    displayCase = mountDisplayCase($("spotlight").firstElementChild, ranks, featured, photo, (country) => {
      origin = country;
      filter();
    });
  }
  filter();
}

function snapshot(focus = document.activeElement?.id) {
  if (currentRank !== null) {
    const state = history.state?.collection;
    return {
      returnSection: state?.returnSection,
      backSteps: state?.backSteps || 0,
      top: scrollY,
      focus
    };
  }
  return { query: search.value, cover: displayCase?.rank(), origin, top: scrollY, focus };
}

function remember(focus) {
  clearTimeout(saveTimer);
  if (routeAddress === location.href) history.replaceState({ collection: snapshot(focus) }, "");
}

function restorePosition(top, focus) {
  if (focus) $(focus)?.focus({ preventScroll: true });
  window.scrollTo({ top, behavior: "instant" });
  // Some browsers finish a native history scroll after dispatching popstate.
  const version = routeVersion;
  requestAnimationFrame(() => {
    if (version === routeVersion && Math.abs(scrollY - top) > 1)
      window.scrollTo({ top, behavior: "instant" });
  });
}

function goToSection(section, behavior, focus = true) {
  if (section === "rankings") {
    if (focus) $("ranksTitle").focus({ preventScroll: true });
    $("rankings").scrollIntoView({ block: "start", behavior });
  } else {
    if (focus) $("loungeLink").focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior });
  }
}

function route(state = {}, { initial = false, smooth = false } = {}) {
  clearTimeout(saveTimer);
  const wasReading = currentRank !== null;
  const match = location.hash.match(/^#cigar-(\d+)$/);
  const rank = match ? Number(match[1]) : null;
  routeVersion++;
  routeAddress = location.href;
  if (week.open) week.close();

  if (rank !== null && ranks.includes(rank)) {
    document.documentElement.dataset.view = "review";
    $("collectionView").hidden = true;
    $("readerView").hidden = false;
    if (rank !== currentRank) {
      releaseReview?.();
      currentRank = rank;
      const cigar = records.get(rank);
      document.title = `${cigar.name} · No. ${rank} · Cigar Aficionado Top 25`;
      const next = records.get(ranks[ranks.indexOf(rank) + 1]);
      releaseReview = mountReview(
        $("readerMain"),
        cigar,
        next,
        photo(rank),
        bandPhoto(rank),
        studioColor(rank)
      );
    }
    const back = $("readerBack");
    back.setAttribute("href", state.returnSection === "top" ? "#top" : "#rankings");
    back.lastElementChild.textContent = state.backSteps
      ? state.returnSection === "top"
        ? "Back to gallery"
        : "Back to rankings"
      : "All rankings";
    restorePosition(state.top ?? 0, state.focus || "readerTitle");
    return;
  }

  if (releaseReview) {
    releaseReview();
    releaseReview = null;
    $("readerMain").replaceChildren();
  }
  currentRank = null;
  document.title = collectionTitle;
  document.documentElement.dataset.view = "collection";
  $("readerView").hidden = true;
  $("collectionView").hidden = false;
  ensureGallery();
  if ("query" in state || "cover" in state) {
    search.value = state.query || "";
    displayCase?.restore(state.origin || "", state.cover);
    filter();
  }
  $("routeMessage").hidden = rank === null;
  if (rank !== null) {
    const day = days[dayOf(rank)];
    $("routeMessage").textContent = day
      ? `No. ${rank} opens ${day.name}, December ${day.date}.`
      : "This rank is outside the Top 25.";
    history.replaceState({ collection: { section: "rankings" } }, "", "#rankings");
    routeAddress = location.href;
  }
  if (state.top != null && rank === null) restorePosition(state.top, state.focus);
  else
    goToSection(
      location.hash === "#rankings" ? "rankings" : "top",
      smooth && !wasReading ? scrollEffect() : "instant",
      !initial || Boolean(location.hash)
    );
}

function visit(hash, state, focus, smooth = false) {
  remember(focus);
  if (hash !== location.hash) history.pushState({ collection: state }, "", hash);
  else history.replaceState({ collection: state }, "", hash);
  route(state, { smooth });
}

document.addEventListener("click", (event) => {
  if (
    event.defaultPrevented ||
    event.button ||
    event.metaKey ||
    event.ctrlKey ||
    event.altKey ||
    event.shiftKey
  )
    return;
  if (event.target.closest("[data-week]")) {
    event.preventDefault();
    week.showModal();
    return;
  }
  const link = event.target.closest('a[href^="#"]');
  if (!link) return;
  if (link.hasAttribute("data-skip-review")) {
    event.preventDefault();
    $("reviewText").focus({ preventScroll: true });
    $("reviewText").scrollIntoView({ behavior: "instant" });
    return;
  }
  if (link.id === "readerBack" && history.state?.collection?.backSteps) {
    event.preventDefault();
    remember();
    history.go(-history.state.collection.backSteps);
    return;
  }
  if (/^#cigar-\d+$/.test(link.hash)) {
    event.preventDefault();
    const previous = history.state?.collection;
    const fromGallery = currentRank === null;
    const returnSection = fromGallery
      ? link.closest("#list")
        ? "rankings"
        : "top"
      : previous?.returnSection;
    const backSteps = fromGallery ? 1 : previous?.backSteps ? previous.backSteps + 1 : 0;
    visit(link.hash, { returnSection, backSteps, top: 0 }, link.id || "featureLink");
    return;
  }
  if (link.hash !== "#top" && link.hash !== "#rankings") return;
  event.preventDefault();
  const browsing = currentRank === null;
  const state = browsing ? snapshot() : { query: "", origin: "", cover: currentRank };
  delete state.top;
  delete state.focus;
  visit(link.hash, state, link.id, browsing && !link.classList.contains("skip"));
});

search.addEventListener("input", () => {
  $("routeMessage").hidden = true;
  filter();
});
$("clearOrigin").addEventListener("click", () => {
  displayCase?.setOrigin("");
  search.focus({ preventScroll: true });
});
wideRankings.addEventListener("change", arrangeLeadingRanks);

function updateMotionPreference() {
  const fluid = !reduced.matches && !navigator.connection?.saveData;
  document.body.classList.toggle("fluid", fluid);
  if (!fluid) document.body.classList.remove("arriving");
}
updateMotionPreference();
if (document.body.classList.contains("fluid") && !location.hash) document.body.classList.add("arriving");
reduced.addEventListener("change", updateMotionPreference);
navigator.connection?.addEventListener("change", updateMotionPreference);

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
week.addEventListener("click", (event) => {
  if (event.target !== week) return;
  const r = week.getBoundingClientRect();
  if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom)
    week.close();
});

window.addEventListener("popstate", (event) => route(event.state?.collection));
window.addEventListener("hashchange", () => {
  if (routeAddress !== location.href) route(history.state?.collection);
});
window.addEventListener(
  "scroll",
  () => {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => remember(), 120);
  },
  { passive: true }
);
window.addEventListener("pagehide", () => remember());
route(history.state?.collection, { initial: true });
