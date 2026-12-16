import {
  live, year, days, records, dayOf, pad, byRank, released,
  rankRange, cabinetHash, cabinetLabel, classicUrl, normalizeArchiveLink
} from "./catalog.js";
import { sponsor, shop, shopLink } from "./partners.js";
import { films, screeningRoom, mountFilm } from "./films.js";
import { adSlot, enableFlexAds } from "./flex-ads.js";
import { syncPrivacyDialog } from "./privacy.js";
import { inspect, leaveInspection } from "./inspection.js";
import { cameraPose, screenPoint, distanceAt } from "./space.js";
import { lightGlass } from "./glass.js";
import { enableCaustics, selectionLens } from "./optics.js";
import { enableTasting } from "./tasting-view.js";
import { top25Process, enableProcess } from "./process.js";
import {
  orderedDays, doorPlate, winnerReveal, createCabinet,
  fillTray, gallery, galleryResults, releaseWeek, tasting
} from "./collection.js";

const $ = (id) => document.getElementById(id);
const stage = $("stage"),
  walk = $("walk"),
  panel = $("panel"),
  body = $("panelBody");
const viewSwitch = $("viewSwitch");
const privacyFooter = stage.querySelector(".privacy-footer");
const viewRail = selectionLens(viewSwitch, '[aria-current="page"]');
const motion = matchMedia("(prefers-reduced-motion: reduce)");
const phone = matchMedia("(max-width:700px) and (orientation:portrait)");
const staticDoorMap = matchMedia("(max-width: 800px), (max-aspect-ratio: 1/1)");
const clamp = (n, min = 0, max = 1) => Math.max(min, Math.min(max, n));
function ease(a, b, value) {
  const t = clamp((value - a) / (b - a));
  return t * t * (3 - 2 * t);
}
const lastStop = days.length + 1;
const journey = orderedDays();
const dayAt = (stop) => days[journey[stop - 2]];
const stopForDay = (index) => journey.indexOf(index) + 2;
const stopHash = (index) => (index < 1 ? "#lounge" : index === 1 ? "#humidor" : cabinetHash(dayAt(index)));
// Centers of the five glass doors in the wall photograph, from left to right.
const doorU = [0.283, 0.422, 0.577, 0.746, 0.917];
const stageHash = () => location.hash || "#lounge";

let articles = [],
  trays = Array(5).fill(0),
  stride = 1,
  active = -1,
  frame = 0,
  camera;
let look = 0,
  tilt = 0,
  drag = null,
  suppressClick = 0,
  currentPanel = "",
  query = "";
let cameraRequested = false,
  destination = null,
  scrollTimer,
  galleryTop = 0,
  galleryFocus = null;
let photoOrigin = null,
  openedFrom = null,
  panelTransition = null,
  photoRail = null,
  stopRail = null,
  disposeLandingAd = null,
  disposeAds = null,
  disposeReader = null;
history.scrollRestoration = "manual";

function buildCabinets() {
  articles = days.map((day, index) => createCabinet(day, index));
  const latest = !byRank && days.filter((day, index) => released(index)).at(-1);
  $("cabinets").replaceChildren(...articles);
  stopRail?.dispose();
  $("stops").innerHTML = [
    "Lounge",
    "Humidor",
    ...journey.map((index) => (byRank ? rankRange(days[index]) : days[index].name.slice(0, 3)))
  ]
    .map(
      (label, i) =>
        '<a class="stop" href="' +
        stopHash(i) +
        '" aria-label="' +
        (i > 1
          ? cabinetLabel(dayAt(i))
          : label) +
        '">' +
        label +
        "</a>"
    )
    .join("");
  stopRail = selectionLens($("stops"), '[aria-current="location"]');
  $("doorPins").innerHTML = journey
    .map((index, position) => {
      const day = days[index],
        open = released(index);
      const label = cabinetLabel(day) + (byRank ? "" : ", December " + day.date + (open ? ", open" : ", sealed"));
      return `<a class="door-pin${day === latest ? " latest-release" : ""}" href="${stopHash(position + 2)}" aria-label="${label}">${doorPlate(day, open)}</a>`;
    })
    .join("");
  if (live) {
    $("introPartner").innerHTML = sponsor() + shopLink();
    $("wallPartner").innerHTML = sponsor();
  }
  const showFilms = films().length > 0;
  $("introFilm").hidden = !showFilms;
  document.title = "Top 25 Cigar Lounge · " + year + " · Cigar Aficionado";
  let welcome = "Explore the 2025 collection, from the Cigar of the Year to No. 25.";
  if (live) {
    let release = "The first cabinet opens December 14 with Nos. 10, 9 and 8.";
    if (byRank) release = "Explore all 25 cigars, from the Cigar of the Year to No. 25.";
    if (window.CA_EDITION_UNAVAILABLE) release = "The latest reviews couldn’t load. Visit Classic Top 25 for the current release.";
    welcome = "Our new beta site runs alongside the classic Top 25. " + release;
    if (latest) {
      const ranks = latest.ranks.filter(rank => records.has(rank));
      const list = new Intl.ListFormat("en").format(ranks.map(String));
      const subject = ranks.length === 1 ? "No. " + list + " is" : "Nos. " + list + " are";
      welcome = latest.id === "fri" ? records.size + " of 25 cigars are live in the beta lounge."
        : subject + " now live in the beta lounge.";
      const enter = $("enter");
      enter.href = cabinetHash(latest);
      enter.querySelector(".cta-label").textContent = "Open " + latest.name + "’s cabinet";
      enter.classList.add("latest-release");
      $("stops").querySelector(`a[href="${enter.hash}"]`).classList.add("latest-release");
    }
  }
  $("welcomeCopy").textContent = welcome;
  active = -1;
}

function measure(p) {
  stride = Math.round(clamp(stage.clientHeight * 0.9, 390, 940));
  walk.style.height = stage.clientHeight + stride * lastStop + "px";
  if (Number.isFinite(p)) window.scrollTo({ top: clamp(p, 0, lastStop) * stride, behavior: "instant" });
  requestDraw();
}
function requestDraw() {
  if (!frame) frame = requestAnimationFrame(draw);
}
function initializeCamera() {
  // The photographic room is already visible while the optional renderer loads.
  if (motion.matches || cameraRequested || navigator.connection?.saveData) return;
  cameraRequested = true;
  import("./camera.js")
    .then(({ loungeCamera }) => {
      camera = loungeCamera($("panorama"), stage, requestDraw);
      syncModelButton();
      requestDraw();
    })
    .catch(() => {});
}
function moveTo(index, smooth) {
  destination = clamp(index, 0, lastStop);
  const top = destination * stride;
  if (Math.abs(window.scrollY - top) < 2) {
    destination = null;
    requestDraw();
    return;
  }
  window.scrollTo({ top, behavior: smooth && !motion.matches ? "smooth" : "instant" });
  requestDraw();
}
function showLandingAd(visible) {
  if (!live) return;
  if (!visible) {
    disposeLandingAd?.();
    disposeLandingAd = null;
    stage.querySelector(":scope > .flex-ad")?.remove();
    stage.style.removeProperty("--billboard-progress");
  } else if (!disposeLandingAd) {
    stage.querySelector(".mast").insertAdjacentHTML("beforebegin", adSlot("index", "billboard_1"));
    disposeLandingAd = enableFlexAds(stage, null);
  }
}
function updateStop(index) {
  if (active === index) return;
  active = index;
  const intro = $("intro");
  intro.inert = index !== 0;
  showLandingAd(index === 0);
  intro.setAttribute("aria-hidden", String(index !== 0));
  $("wallMap").inert = index !== 1;
  $("wallMap").setAttribute("aria-hidden", String(index !== 1));
  $("position").textContent = index < 2 ? (index === 0 ? "Lounge" : "Humidor") : pad(index - 1) + " / 05";
  $("previous").disabled = index === 0;
  $("next").disabled = index === lastStop;
  const stopName = (i) => (i === 0 ? "the lounge" : i === 1 ? "the humidor" : cabinetLabel(dayAt(i)));
  if (index > 0) $("previous").setAttribute("aria-label", "Previous · " + stopName(index - 1));
  if (index < lastStop) $("next").setAttribute("aria-label", "Next · " + stopName(index + 1));
  $("stopAnnouncement").textContent = stopName(index);
  $("travelHint").textContent = motion.matches
    ? index === 1
      ? "Choose a cabinet"
      : index === lastStop
        ? "Choose a cigar"
        : "Scroll to explore"
    : index === lastStop
      ? "Drag to look around"
      : index === 1
        ? "Drag to look around"
        : index
          ? "Scroll to the next cabinet"
          : phone.matches
            ? "Swipe up to enter"
            : "Scroll to enter · Drag to look";
  $("stops")
    .querySelectorAll(".stop")
    .forEach((link, i) => {
      if (i === index) link.setAttribute("aria-current", "location");
      else link.removeAttribute("aria-current");
    });
  stopRail?.align();
  articles.forEach((article, i) => {
    const on = stopForDay(i) === index;
    article.classList.toggle("active", on);
    article.inert = !on;
    article.setAttribute("aria-hidden", String(!on));
  });
}
function draw() {
  frame = 0;
  if (panel.open) return;
  const actual = clamp(window.scrollY / stride, 0, lastStop);
  const reduced = motion.matches;
  const p = reduced ? Math.round(actual) : actual;
  const small = phone.matches,
    w = stage.clientWidth,
    h = stage.clientHeight;
  const index = Math.round(p);
  updateStop(index);
  // Let the billboard scroll out above the masthead before entering the room.
  if (disposeLandingAd) stage.style.setProperty("--billboard-progress", ease(0, 0.49, p).toFixed(4));
  const entrance = ease(0.08, 0.91, p);
  const entryGlass = $("entryGlass");
  entryGlass.hidden = reduced || entrance === 0 || entrance === 1;
  if (!entryGlass.hidden) {
    entryGlass.style.opacity = (Math.sin(Math.PI * entrance) * 0.53).toFixed(3);
    entryGlass.style.setProperty("--passage", (entrance * 52).toFixed(2) + "vw");
  }
  const wall = ease(0.17, 0.94, p);
  const sway = reduced ? 0 : look;
  const mapTurn = small ? -0.56 : staticDoorMap.matches ? 0.22 : 0.65;
  const chapter = ease(1, 2, p);
  const baseTurn = mapTurn * (1 - chapter) + (-0.68 + 0.4 * Math.max(0, p - 2)) * chapter;
  const loungeTurn = small ? 0.03 : 0.1;
  const turn = clamp((1 - wall) * (loungeTurn + 0.48 * entrance) + wall * baseTurn + sway, -1, 1);
  // Pull back at the wall to frame the five physical doors on desktop.
  const wallZoom = staticDoorMap.matches ? 0.93 : clamp((1.82 * h) / w, 0.93, 1.18);
  const zoom = reduced
    ? 0.97
    : 0.96 -
      0.03 * entrance -
      0.115 * chapter -
      0.055 * Math.sin(Math.PI * p) ** 2 +
      (wallZoom - 0.93) * wall * (1 - chapter);
  const pose = cameraPose(
    w,
    h,
    turn,
    tilt,
    zoom,
    0.015 + 0.17 * entrance + 0.13 * Math.sin(Math.PI * p) ** 2
  );
  stage.style.setProperty("--wall-edge", Math.max(0, (1 - 1 / zoom) * 66).toFixed(2) + "%");
  const [plateX, plateY] = screenPoint(0, 0, 0, pose, false);
  const still = $("still"),
    wallStill = $("wallStill");
  still.style.backgroundSize = `${(w / (pose.viewX * zoom)).toFixed(1)}px ${(h / (pose.viewY * zoom)).toFixed(1)}px`;
  still.style.backgroundPosition = `${(plateX * w).toFixed(1)}px ${(plateY * h).toFixed(1)}px`;
  wallStill.style.opacity = wall.toFixed(3);
  const hasMesh = !reduced && Boolean(camera?.draw(pose, wall));
  if (!hasMesh) {
    $("panorama").classList.remove("ready");
  }
  const intro = $("intro");
  intro.style.visibility = p >= 0.98 ? "hidden" : "visible";
  if (p < 0.98) {
    const off = ease(0.03, 0.76, p);
    intro.style.opacity = 1 - off;
    const welcome = intro.querySelector(".welcome");
    welcome.style.setProperty("--display-width", (121 - off * 35).toFixed(1) + "%");
    welcome.style.transform =
      "translate3d(" + (-off * 0.13 * w - sway * 5) + "px," + (small ? "0" : "-50%") + ",0)";
  }
  const handle = $("humidorPin");
  const [hx, hy] = screenPoint(0.696, 0.415, distanceAt(0.696, 0.415), pose, hasMesh);
  handle.hidden = index !== 0 || hx < 0.04 || hx > 0.96;
  handle.style.left = hx * 100 + "%";
  handle.style.top = `max(${hy * 100}%, var(--pin-clearance, 0px))`;
  handle.style.opacity = 1 - entrance;
  const map = $("wallMap"),
    distanceToWall = Math.abs(p - 1);
  map.hidden = distanceToWall >= 0.98;
  map.style.visibility = map.hidden ? "hidden" : "visible";
  if (distanceToWall < 0.98) {
    map.style.opacity = 1 - ease(0.09, 0.75, distanceToWall);
    if (!reduced && !staticDoorMap.matches) {
      const pins = [...$("doorPins").children];
      const width = pins[0].offsetWidth,
        spacing = width + 8,
        margin = width / 2 + 8;
      let leftLimit = margin;
      pins.forEach((pin, i) => {
        const u = doorU[i],
          v = 0.54 - i * 0.008;
        const [x, y] = screenPoint(u, v, distanceAt(u, v, true), pose, hasMesh);
        // Park out-of-view doors at the edge while preserving five distinct tap targets.
        const rightLimit = w - margin - spacing * (pins.length - 1 - i);
        const center = clamp(x * w, leftLimit, rightLimit);
        leftLimit = center + spacing;
        pin.style.left = center.toFixed(1) + "px";
        pin.style.top = (y * 100).toFixed(2) + "%";
        pin.classList.toggle("edge-left", x < 0);
        pin.classList.toggle("edge-right", x > 1);
      });
    }
  }
  articles.forEach((article, i) => {
    const delta = stopForDay(i) - p,
      distance = Math.abs(delta);
    const visible = distance < 0.99;
    article.classList.toggle("show", visible);
    if (!visible) return;
    fillTray(article, i, trays[i]);
    const travel = ease(0.02, 0.99, distance);
    const drift = Math.sign(delta) * travel;
    const copy = article.querySelector(".cab-copy"),
      wrap = article.querySelector(".case-wrap");
    copy.style.opacity = 1 - ease(0.16, 0.62, distance);
    copy.style.setProperty("--display-width", (103 - travel * 24).toFixed(1) + "%");
    copy.style.transform = "translate3d(" + drift * w * 0.14 + "px," + (small ? "0" : "-50%") + ",0)";
    wrap.style.opacity = 1 - ease(0.55, 0.97, distance);
    wrap.style.transform =
      "translate3d(" +
      (drift * w * (small ? 0.94 : 0.77) - sway * 9) +
      "px," +
      (small ? "0" : "-50%") +
      "," +
      -travel * 210 +
      "px) rotateY(" +
      (-drift * 51 + sway * 2.5) +
      "deg) rotateZ(" +
      -drift * 2.8 +
      "deg)";
    const door = article.querySelector(".door"),
      open = released(i) ? 1 - ease(0.12, 0.64, distance) : 0;
    if (door) {
      door.style.setProperty("--glazing", (open * -35).toFixed(1) + "%");
      door.style.transform = "perspective(1000px) rotateY(" + -105 * open + "deg)";
      door.style.opacity = 1 - ease(0.68, 1, open);
    }
  });
  if (destination !== null && Math.abs(actual - destination) < 0.008) destination = null;
}
function syncAddress() {
  if (panel.open || destination !== null || active < 0) return;
  const hash = stageHash(),
    current = stopHash(active);
  if (hash === current || (active && hash.startsWith(current + "/"))) return;
  history.replaceState(history.state, "", location.pathname + location.search + current);
}
window.addEventListener(
  "scroll",
  () => {
    requestDraw();
    clearTimeout(scrollTimer);
    scrollTimer = setTimeout(syncAddress, 200);
  },
  { passive: true }
);
for (const event of ["wheel", "touchstart"])
  stage.addEventListener(
    event,
    () => {
      destination = null;
    },
    { passive: true }
  );
let stageWidth = 0,
  stageHeight = 0;
new ResizeObserver(() => {
  const w = stage.clientWidth,
    h = stage.clientHeight;
  if (w === stageWidth && h === stageHeight) return;
  const pos = destination ?? clamp(window.scrollY / stride, 0, lastStop);
  stageWidth = w;
  stageHeight = h;
  measure(pos);
}).observe(stage);
motion.addEventListener("change", () => {
  active = -1;
  initializeCamera();
  syncModelButton();
  requestDraw();
});

function photoFlight(origin) {
  if (motion.matches || !origin || typeof Element.prototype.animate !== "function") return;
  const target = body.querySelector(".profile-shot");
  if (!target) return;
  const dest = target.getBoundingClientRect();
  const dx = origin.x + origin.width / 2 - (dest.x + dest.width / 2);
  const dy = origin.y + origin.height / 2 - (dest.y + dest.height / 2);
  const clone = document.createElement("img");
  clone.src = target.src;
  clone.alt = "";
  clone.setAttribute("aria-hidden", "true");
  const width = target.offsetWidth;
  Object.assign(clone.style, {
    position: "fixed",
    width: width + "px",
    height: "auto",
    zIndex: "9",
    pointerEvents: "none",
    left: dest.x + dest.width / 2 + "px",
    top: dest.y + dest.height / 2 + "px",
    filter: "drop-shadow(0 9px 7px #100d08a6)"
  });
  panel.append(clone);
  target.style.visibility = "hidden";
  const anim = clone.animate(
    [
      {
        transform:
          "translate(-50%,-50%) translate(" +
          dx +
          "px," +
          dy +
          "px) rotate(-2deg) scale(" +
          clamp(origin.width / width, 0.12, 1.6) +
          ")"
      },
      { transform: "translate(-50%,-50%) rotate(-14deg)" }
    ],
    { duration: 450, easing: "cubic-bezier(.22,.72,.2,1)" }
  );
  function finish() {
    clone.remove();
    target.style.visibility = "";
    if (panelTransition === anim) panelTransition = null;
  }
  anim.onfinish = finish;
  anim.oncancel = finish;
  panelTransition = anim;
}

function syncModelButton() {
  const model = body.querySelector('[data-photo="model"]');
  if (!model) return;
  model.hidden = !camera || motion.matches || records.get(Number(model.closest(".review-photo").dataset.rank))?.relief === false;
  if (model.hidden && model.getAttribute("aria-pressed") === "true")
    body.querySelector('[data-photo="profile"]').click();
  photoRail?.align(false);
}
function syncViewSwitch(galleryOpen, cigar) {
  const head = document.querySelector(".dialog-head");
  const slot = panel.open ? head : stage.querySelector(".mast");
  if (viewSwitch.parentElement !== slot)
    slot.insertBefore(viewSwitch, panel.open ? $("closePanel") : slot.querySelector(".week-link"));
  $("classicNav").href = classicUrl(cigar);
  const roomLink = $("roomNav"),
    galleryLink = viewSwitch.querySelector('a[href="#gallery"]');
  const selected = galleryOpen ? galleryLink : roomLink;
  roomLink.href = galleryOpen ? stopHash(Math.max(0, active)) : "#lounge";
  for (const link of [roomLink, galleryLink]) {
    if (link === selected) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }
  viewSwitch.dataset.view = galleryOpen ? "gallery" : "lounge";
  head.classList.toggle("has-view-switch", galleryOpen);
  viewRail.align();
}
function openPanel(kind, rank) {
  const id = kind + (rank || "");
  if (currentPanel === id && panel.open) return;
  const cabinetBounds =
    kind === "reveal" && !panel.open
      ? stage.querySelector(".winner-cabinet.active .winner-object")?.getBoundingClientRect()
      : null;
  if (currentPanel === "gallery") {
    galleryTop = panel.scrollTop;
    galleryFocus = document.activeElement?.closest('.gallery-page a[href^="#"]')?.getAttribute("href") || null;
  }
  if (!panel.open) {
    showLandingAd(false);
    openedFrom = document.activeElement;
    panel.showModal();
    stage.inert = true;
    panel.append(privacyFooter);
  }
  panelTransition?.cancel();
  photoRail?.dispose();
  photoRail = null;
  disposeAds?.();
  disposeAds = null;
  disposeReader?.();
  disposeReader = null;
  leaveInspection();
  currentPanel = id;
  syncViewSwitch(kind === "gallery", kind === "review" || kind === "reveal" ? records.get(rank) : null);
  if (kind === "films") body.innerHTML = screeningRoom(rank);
  if (kind === "week") body.innerHTML = releaseWeek();
  if (kind === "shop") body.innerHTML = shop();
  if (kind === "process") body.innerHTML = top25Process();
  if (kind === "gallery") {
    body.innerHTML = gallery();
    $("search").value = query;
    $("results").innerHTML = galleryResults(query);
  }
  if (kind === "reveal") {
    body.innerHTML = winnerReveal();
    const theater = body.querySelector(".winner-theater");
    const object = theater.querySelector(".winner-object");
    const replay = !history.state?.humidorOpen;
    if (replay && !motion.matches) {
      const dest = object.getBoundingClientRect();
      if (cabinetBounds && dest.width && cabinetBounds.width)
        object.animate(
          [
            {
              transform:
                "translate(" +
                (cabinetBounds.x + cabinetBounds.width / 2 - dest.x - dest.width / 2) +
                "px," +
                (cabinetBounds.y + cabinetBounds.height / 2 - dest.y - dest.height / 2) +
                "px) scale(" +
                cabinetBounds.width / dest.width +
                ")"
            },
            { transform: "none" }
          ],
          { duration: 520, easing: "cubic-bezier(.2,.72,.22,1)" }
        );
      requestAnimationFrame(() => requestAnimationFrame(() => theater.classList.add("doors-open")));
    } else theater.classList.add("doors-open", "already-open");
    history.replaceState({ ...history.state, humidorOpen: true }, "");
  }
  if (kind === "review") body.innerHTML = tasting(rank);
  disposeAds = enableFlexAds(body, panel);
  panel.scrollTop = kind === "gallery" ? galleryTop : 0;
  if (kind === "process") disposeReader = enableProcess(panel, motion);
  if (kind === "review" || kind === "reveal") {
    disposeReader = enableTasting(panel);
    syncModelButton();
    photoRail = selectionLens(body.querySelector(".photo-switch"), '[aria-pressed="true"]:not([hidden])');
  }
  const focus = kind === "gallery" && galleryFocus && body.querySelector('a[href="' + galleryFocus + '"]');
  if (focus) focus.focus({ preventScroll: true });
  else {
    const title = $("panelTitle");
    title.tabIndex = -1;
    title.focus({ preventScroll: true });
  }
  if (kind === "review") photoFlight(photoOrigin);
  photoOrigin = null;
  syncPrivacyDialog();
}
function closePanel() {
  if (!panel.open) return;
  active = -1;
  panelTransition?.cancel();
  photoRail?.dispose();
  photoRail = null;
  disposeAds?.();
  disposeAds = null;
  disposeReader?.();
  disposeReader = null;
  if (currentPanel === "gallery") {
    galleryTop = panel.scrollTop;
    galleryFocus = null;
  }
  leaveInspection();
  currentPanel = "";
  stage.inert = false;
  panel.close();
  stage.append(privacyFooter);
  syncViewSwitch(false);
  if (openedFrom?.isConnected && !openedFrom.closest("[inert]")) openedFrom.focus({ preventScroll: true });
  openedFrom = null;
  requestDraw();
}
function route(smooth = false) {
  normalizeArchiveLink("#humidor");
  const [mode, key, place, detail] = location.hash.slice(1).split("/");
  if (["gallery", "index", "list"].includes(mode)) {
    openPanel("gallery");
    return;
  }
  if (mode === "process") {
    openPanel("process");
    return;
  }
  if (mode === "films") {
    const list = films();
    openPanel("films", list.find((c) => c.rank === Number(key))?.rank || list[0]?.rank);
    return;
  }
  if (live && (mode === "week" || mode === "shop")) {
    openPanel(mode);
    return;
  }
  let rank = null,
    cabinet = 0,
    index = -1;
  if (mode === "humidor" || (mode === "room" && !key)) {
    cabinet = 1;
  } else if (["review", "edition", "feature", "reveal"].includes(mode)) {
    rank = mode === "feature" ? 1 : Number(key);
    if (mode === "reveal" && rank !== 1) rank = null;
    index = rank ? dayOf(rank) : -1;
    if (index >= 0) cabinet = stopForDay(index);
  } else if (mode === "room") {
    index = days.findIndex((day) => cabinetHash(day) === "#room/" + key);
    cabinet = index >= 0 ? stopForDay(index) : 1;
    if (index >= 0 && days[index].ranks.includes(Number(place))) rank = Number(place);
  }
  if (rank && index >= 0 && released(index) && records.has(rank)) {
    trays[index] = Math.floor(days[index].ranks.indexOf(rank) / 3);
    fillTray(articles[index], index, trays[index]);
    if (mode === "review" || mode === "feature" || mode === "reveal" || detail === "review") {
      if (!history.state?.loungeLink) moveTo(cabinet, false);
      openPanel(mode === "reveal" ? "reveal" : "review", rank);
      return;
    }
  }
  closePanel();
  photoOrigin = null;
  moveTo(cabinet, smooth);
}
function navigate(href, smooth = true) {
  const url = new URL(href, location.href);
  if (url.href !== location.href) {
    // Some browsers restrict pushState in the downloadable edition.
    try {
      history.pushState({ loungeLink: true, previous: location.href }, "", url);
    } catch {
      location.assign(url.href);
      return;
    }
  }
  route(smooth);
}
function dismiss() {
  if (history.state?.loungeLink && history.state.previous) history.back();
  else {
    const id = /^(review|reveal)/.test(currentPanel) ? Number(currentPanel.slice(6)) : null;
    const stop = id ? stopForDay(dayOf(id)) : Math.max(0, active);
    history.replaceState(null, "", location.pathname + location.search + stopHash(stop));
    route(false);
  }
}
$("closePanel").onclick = dismiss;
panel.addEventListener("cancel", (event) => {
  event.preventDefault();
  dismiss();
});
addEventListener("popstate", () => route(false));
addEventListener("hashchange", () => route(false));
$("previous").onclick = () => navigate(stopHash(clamp(active - 1, 0, lastStop)));
$("next").onclick = () => navigate(stopHash(clamp(active + 1, 0, lastStop)));
body.addEventListener("input", (event) => {
  if (event.target.id !== "search") return;
  query = event.target.value;
  galleryFocus = null;
  galleryTop = 0;
  $("results").innerHTML = galleryResults(query);
});
document.addEventListener("click", (event) => {
  if (
    event.defaultPrevented ||
    event.button !== 0 ||
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey
  )
    return;
  const play = event.target.closest("[data-play]");
  if (play) { mountFilm(play); return; }
  const a = event.target.closest("a");
  if (a && !a.target && a.origin === location.origin && a.pathname === location.pathname) {
    event.preventDefault();
    if (a.hasAttribute("data-read-winner")) {
      const story = $("storyTitle");
      story.focus({ preventScroll: true });
      story.scrollIntoView({ block: "start", behavior: motion.matches ? "instant" : "smooth" });
      return;
    }
    if (a.hash.startsWith("#review/")) photoOrigin = a.querySelector("img")?.getBoundingClientRect();
    if (a.classList.contains("door-pin") && !motion.matches) {
      const root = document.documentElement;
      if (document.startViewTransition) {
        const bounds = a.getBoundingClientRect();
        root.style.setProperty("--door-x", bounds.left + bounds.width / 2 + "px");
        root.style.setProperty("--door-y", bounds.top + 15 + "px");
        root.classList.add("entering-door");
        const trip = document.startViewTransition(() => {
          navigate(a.href, false);
          draw();
        });
        trip.finished.finally(() => root.classList.remove("entering-door"));
      } else navigate(a.href, false);
    } else navigate(a.href);
    return;
  }
  const tray = event.target.closest("[data-tray]");
  if (tray && tray.tagName === "BUTTON") {
    const i = journey[active - 2];
    if (i !== 4) return;
    const offset = Number(tray.dataset.tray);
    trays[i] = clamp(trays[i] + offset, 0, 4);
    fillTray(articles[i], i, trays[i]);
    const foot = articles[i].querySelector(".case-foot");
    const next =
      foot.querySelector('button[data-tray="' + offset + '"]:enabled') ||
      foot.querySelector("button:enabled");
    next?.focus({ preventScroll: true });
    const shelf = articles[i].querySelector(".shelf");
    if (!motion.matches) {
      foot.animate(
        [
          { transform: "translateX(0) scaleX(1)" },
          { transform: "translateX(" + offset * 3 + "px) scaleX(1.035)", offset: 0.24 },
          { transform: "translateX(" + -offset + "px) scaleX(.991)", offset: 0.65 },
          { transform: "translateX(0) scaleX(1)" }
        ],
        { duration: 340, easing: "ease-out" }
      );
      foot.querySelector(".tray-status").animate(
        [
          { transform: "translateY(" + offset * 6 + "px)", opacity: 0.55 },
          { transform: "translateY(0)", opacity: 1 }
        ],
        { duration: 215, easing: "ease-out" }
      );
      shelf.animate(
        [
          { transform: "translateX(" + offset * 22 + "px)", opacity: 0.4 },
          { transform: "none", opacity: 1 }
        ],
        { duration: 260 }
      );
    }
  }
  const button = event.target.closest("[data-photo]");
  if (button) {
    const mode = button.dataset.photo,
      box = button.closest(".review-photo");
    const macro = box.querySelector(".band-view"),
      img = macro?.querySelector("img");
    if (mode === "band" && !img.getAttribute("src")) img.src = img.dataset.src;
    const photo = box.querySelector(".profile-shot");
    photo.hidden = mode === "band";
    if (macro) macro.hidden = mode !== "band";
    box.querySelector(".turn-view").hidden = mode !== "model";
    box.querySelectorAll("[data-photo]").forEach((b) => b.setAttribute("aria-pressed", String(b === button)));
    photoRail?.align();
    if (mode === "model") inspect(box);
    else {
      leaveInspection();
      if (!motion.matches)
        (mode === "band" ? macro : photo).animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220 });
    }
  }
});
stage.addEventListener("pointerdown", (event) => {
  suppressClick = 0;
  if (!event.isPrimary || event.button !== 0 || event.target.closest("nav,header")) return;
  drag = { id: event.pointerId, x: event.clientX, y: event.clientY, look, tilt, horizontal: false };
});
stage.addEventListener("pointermove", (event) => {
  if (!drag || drag.id !== event.pointerId || motion.matches) return;
  const dx = event.clientX - drag.x,
    dy = event.clientY - drag.y;
  if (!drag.horizontal) {
    if (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)) {
      drag = null;
      return;
    }
    if (Math.abs(dx) < 7 || Math.abs(dx) < Math.abs(dy)) return;
    drag.horizontal = true;
    stage.setPointerCapture(event.pointerId);
  }
  look = clamp(drag.look - (dx / stage.clientWidth) * 2.8, -2, 2);
  tilt = clamp(drag.tilt + (dy / stage.clientHeight) * 1.7, -1, 1);
  stage.style.cursor = "grabbing";
  requestDraw();
});
function endDrag(event) {
  if (!drag || drag.id !== event.pointerId) return;
  if (drag.horizontal) suppressClick = performance.now() + 350;
  drag = null;
  stage.style.cursor = "";
}
stage.addEventListener("pointerup", endDrag);
stage.addEventListener("pointercancel", endDrag);
stage.addEventListener(
  "click",
  (event) => {
    if (performance.now() < suppressClick) {
      event.preventDefault();
      event.stopPropagation();
    }
  },
  true
);
window.addEventListener("keydown", (event) => {
  if (
    panel.open ||
    event.altKey ||
    event.ctrlKey ||
    event.metaKey ||
    event.target.closest("input,select,textarea,#CybotCookiebotDialog") ||
    !["ArrowLeft", "ArrowRight"].includes(event.key)
  )
    return;
  event.preventDefault();
  navigate(stopHash(clamp(active + (event.key === "ArrowRight" ? 1 : -1), 0, lastStop)));
});
lightGlass();
enableCaustics();
buildCabinets();
measure();
draw();
route(false);
initializeCamera();
