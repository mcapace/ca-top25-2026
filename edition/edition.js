import { liftSheet, carryProof } from "./fold.js";
import { Press } from "./press.js";
import { bandMask } from "./band-mask.js";

// Public rehearsal data only. The date control selects an edition of the 2025 archive.
const days = [
  { id: "mon", name: "Monday", date: 21, ranks: [10, 9, 8] },
  { id: "tue", name: "Tuesday", date: 22, ranks: [7, 6, 5] },
  { id: "wed", name: "Wednesday", date: 23, ranks: [4, 3, 2] },
  { id: "thu", name: "Thursday", date: 24, ranks: [1] },
  { id: "fri", name: "Friday", date: 25, ranks: Array.from({ length: 15 }, (_, i) => i + 11) },
];
const records = new Map(window.CA_TOP25.map(c => [c.rank, c]));
const dayOf = rank => days.findIndex(day => day.ranks.includes(rank));
const range = day => day.ranks.length === 1 ? "No. 1" : "Nos. " + day.ranks[0] + "–" + day.ranks.at(-1);
const cutout = rank => "../assets/" + (rank <= 2 ? "hi/" : "") + "k" + rank + ".webp";
const bandPhoto = rank => "../assets/b" + rank + ".webp";
const escape = value => String(value).replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" })[c]);
const $ = id => document.getElementById(id);
const motion = matchMedia("(prefers-reduced-motion: reduce)");
const palette = [
  ["#d6c7a5","#64452d"],["#dccd9e","#53492e"],["#babbb4","#353c3c"],["#d7ad9b","#7d3728"],["#bcb6c5","#493d52"],
  ["#c0d9ce","#335c4d"],["#d9bdac","#693e37"],["#dbbbad","#7b4038"],["#bdc9b1","#415943"],["#d4c397","#534b2b"],
  ["#ded1c8","#665147"],["#b6c8cb","#314b54"],["#d7bac6","#693c57"],["#b0d1cf","#265658"],["#d0cec0","#5b5948"],
  ["#b9c6d4","#3c5168"],["#d4d1cb","#504b46"],["#dfc09e","#775431"],["#c8b6a3","#604939"],["#cfbea8","#5f4c35"],
  ["#bdc8c4","#344e48"],["#dbcaac","#60492f"],["#cdceb4","#51543b"],["#dfc5ac","#744c39"],["#e0d1a5","#6a5d36"],
];
const storageKey = "ca.top25.newspaper.archive-2025.clippings";
const clipped = new Set();
try {
  const values = JSON.parse(localStorage.getItem(storageKey) || "[]");
  if (Array.isArray(values)) for (const value of values) if (records.has(value)) clipped.add(value);
} catch { /* Storage can be unavailable in a private session. */ }

let stage = 0, rank = 10, view = "", revealed = false;
let room, roomLoading, roomStage;
const lastRank = new Map();
const identified = new Set(clipped);
let indexLayout = "list";
const plateNode = $("plate");
let press, pressDrag, pressModelKey, photoView = "profile";
let fold, cornerDrag, lastCorner = 0, pullDrag, ignorePull = 0;
const indexDialog = $("indexDialog");
const dayIndex = id => days.findIndex(day => day.id === id);

function stageFromURL() {
  const id = new URL(location.href).searchParams.get("day");
  return id === "before" ? -1 : Math.max(0, dayIndex(id));
}
function address() {
  const [mode, key, selected, detail] = location.hash.slice(1).split("/");
  const latest = days[Math.max(0,stage)].ranks[0];
  if (mode === "room") {
    const index = Math.max(0,dayIndex(key));
    const place = Number(selected);
    return { view:"room",rank:dayOf(place) === index ? place : days[index].ranks[0],revealed:detail === "review" };
  }
  if (mode === "edition" || mode === "review") {
    const place = Number(key);
    return { view: "paper", rank: records.has(place) ? place : latest, revealed: mode === "review" };
  }
  const saved = history.state?.coverRank;
  return { view: "cover", rank: records.has(saved) ? saved : latest, revealed: false };
}
function urlFor(mode, place, open = false) {
  if (mode === "cover") return "";
  if (mode === "room") {
    const day = days[dayOf(place)];
    return "#room/" + day.id + (place === day.ranks[0] && !open ? "" : "/" + place) + (open ? "/review" : "");
  }
  return "#" + (open ? "review/" : "edition/") + place;
}
function go(mode, place = rank, open = false) {
  const hash = urlFor(mode, place, open);
  if (location.hash !== hash) history.pushState(mode === "cover" ? {coverRank:place} : null, "", location.pathname + location.search + hash);
  renderRoute();
}
function dayButtons(node, active, callback) {
  node.replaceChildren(...days.map((day, index) => {
    const button = document.createElement("button");
    button.innerHTML = day.name.slice(0,3) + ' <span class="day-date">· ' + day.date + '</span>';
    button.setAttribute("aria-label", day.name + ", December " + day.date + ", " + range(day) + (index > stage ? ", sealed" : ", released"));
    if (index === active) button.setAttribute("aria-current","date");
    button.onclick = () => callback(index);
    return button;
  }));
}
function placeSleeve(element, c) {
  const [left,width] = c.bandPosition || [.42,.47];
  element.style.setProperty("--band-start",left*100+"%");
  element.style.setProperty("--band-width",width*100+"%");
}
function printCover(direction = 0) {
  const index = dayOf(rank), day = days[index];
  const available = index <= stage;
  const c = available ? records.get(rank) : null;
  const named = available && identified.has(rank);
  const key = stage + "/" + rank + "/" + named;
  $("coverDate").textContent = available ? day.name + ", December " + day.date + ", 2026" : "December 21–25, 2026";
  $("coverDek").textContent = [
    "Three cigars open the editors’ annual countdown.",
    "The countdown continues with the next three blind tastings.",
    "The final three contenders before Cigar of the Year.",
    "A special edition for the editors’ Cigar of the Year.",
    "The final fifteen cigars complete the annual ranking.",
  ][available ? index : -1] || (stage < 0 ? "The first three places open Monday, December 21." : "This edition opens " + day.name + ", December " + day.date + ".");
  $("pressFolio").textContent = c ? "No. " + rank + "   /   " + (named ? c.country : "Blind tasting") + "   /   2025 archive" : "Sealed edition   /   December " + day.date;
  $("pressName").textContent = c ? (named ? c.name : "“" + c.blindExcerpt + "”") : "The annual blind tasting";
  $("pressNav").hidden = !c || day.ranks.length < 2;
  $("pressStage").tabIndex = !c || day.ranks.length < 2 ? -1 : 0;
  $("coverDays").replaceChildren(...days.map((edition, i) => {
    const link = document.createElement("button");
    const span = document.createElement("span");
    span.textContent = edition.name.slice(0,3) + " " + edition.date;
    const label = document.createElement("strong");
    label.textContent = edition.ranks.length === 1 ? "No. 1" : edition.ranks[0] + "–" + edition.ranks.at(-1);
    link.append(span,label);
    if (index === i) link.setAttribute("aria-current","date");
    link.setAttribute("aria-label",edition.name + ", " + range(edition) + (i <= stage ? ", read edition" : ", see release date"));
    link.onclick = () => go("paper",edition.ranks[0]);
    return link;
  }));
  $("coverSpecimen").hidden = !c;
  $("coverSleeve").hidden = !c || named;
  if (c) {
    $("coverCigar").src = cutout(rank);
    $("coverCigar").alt = named ? c.name + ", 2025 archive photograph" : "Numbered blind tasting sample " + rank;
    $("coverSleeve").textContent = rank;
    placeSleeve($("coverSpecimen"),c);
  } else $("coverCigar").removeAttribute("src");
  if (pressModelKey === key) return;
  if (!direction) $("pressStage").classList.remove("printing");
  pressModelKey = key;
  const [color,ink] = c ? palette[rank-1] : ["#d5cdbb","#716650"];
  // This first frame also remains usable if a browser cannot create a canvas.
  const still = document.createElement("div");
  still.className = "ink-still";
  const number = document.createElement("strong");
  number.textContent = c ? rank : "25";
  still.append(number);

  $("pressPoster").replaceChildren(still);
  if (!press) press = new Press($("pressStage"),$("pressCanvas"),$("pressPoster"));
  press.set({cigar:c,named,profile:c && cutout(rank),band:named && bandPhoto(rank),color,ink,
    date:day.name + ", Dec. " + day.date,count:c ? day.ranks.length : 0},direction).catch(() => {
    if (pressModelKey === key) $("pressStage").classList.remove("printing");
  });
}

function advanceProof(direction) {
  if (view !== "cover" || dayOf(rank) > stage) return;
  const places = days[dayOf(rank)].ranks;
  if (places.length < 2) return;
  rank = places[(places.indexOf(rank) + direction + places.length) % places.length];
  history.replaceState({...history.state,coverRank:rank},"",location.href);
  printCover(direction);
}

function setPhotoView(mode) {
  photoView = mode;
  const detail = revealed && mode === "band";
  if (detail) {
    $("bandPhoto").src = bandPhoto(rank);
    $("bandPhoto").style.clipPath = bandMask(rank);
    $("bandPhoto").alt = "Band detail of " + records.get(rank).name + ", from the 2025 archive";
  } else $("bandPhoto").removeAttribute("src");
  $("bandDetail").hidden = !detail;
  $("plate").classList.toggle("macro",detail);
  for (const button of $("photoViews").children) button.setAttribute("aria-pressed",String(button.dataset.photo === mode));
}
function wallProof(day, index) {
  const paper = document.createElement("article");
  paper.className = "wall-proof";
  const available = index <= stage;
  const lead = lastRank.get(index) || day.ranks[0];
  const [bg, ink] = available ? palette[lead-1] : ["#cbc8bb","#69695f"];
  paper.style.setProperty("--wall-bg",bg);
  paper.style.setProperty("--wall-ink",ink);
  paper.innerHTML = '<div class="wall-day"><span>Cigar Aficionado</span><span>Dec. ' + day.date +
    '</span></div><div class="wall-art"><span>' + range(day).replace(/^Nos?\. /,"") + '</span>' +
    (available ? '<img class="wall-band" src="' + bandPhoto(lead) + '" alt=""><img class="wall-cigar" src="' + cutout(lead) + '" alt="">' : '') +
    '</div><div class="wall-slot"></div><div class="wall-foot">' + day.name + '’s edition <small>' + range(day) +
    '</small></div><button class="pick-wall" data-wall="' + index + '" aria-label="Turn to ' + day.name + '’s edition"></button>';
  return paper;
}

async function showDesk() {
  if (!roomLoading) roomLoading = import("./room.js");
  const { TastingRoom } = await roomLoading;
  if (view === "cover") return;
  if (!room) {
    room = new TastingRoom({
      viewport:$("viewport"),world:$("roomWorld"),canvas:$("roomCanvas"),still:$("roomStill"),reduced:motion,
      onSelect(i) {
        if (dayOf(rank) !== i) go(view,lastRank.get(i) || days[i].ranks[0]);
      },
    });
  }
  if (roomStage !== stage) {
    $("plateHome").append(plateNode);
    room.setWalls(days.map(wallProof));
    roomStage = stage;
  }
  const index = dayOf(rank);
  for (const [i,wall] of room.walls.entries()) {
    const proof = wall.firstElementChild;
    const active = i === index;
    if (i <= stage) {
      const place = lastRank.get(i) || days[i].ranks[0];
      if (proof.dataset.place !== String(place)) {
        proof.dataset.place = place;
        proof.querySelector(".wall-cigar").src = cutout(place);
        proof.querySelector(".wall-band").src = bandPhoto(place);
        proof.style.setProperty("--wall-bg",palette[place-1][0]);
        proof.style.setProperty("--wall-ink",palette[place-1][1]);
      }
    }
    proof.classList.toggle("active-proof",active);
    proof.querySelector(".pick-wall").hidden = active;
    const slot = proof.querySelector(".wall-slot");
    if (active && plateNode.parentNode !== slot) slot.append(plateNode);
  }
  $("plateHome").hidden = true;
  $("prevWall").disabled = index === 0;
  $("nextWall").disabled = index === days.length - 1;
  room.show(index);
}
function reviewMarkup(c) {
  const note = escape(window.caTastingLine(c));
  const marked = clipped.has(c.rank);
  const specs = [["Origin",c.country],["Wrapper",c.wrapper],["Binder",c.binder],["Filler",c.filler],["Size",c.len + '″ × ' + c.ring]];
  return '<p class="story-meta">' + c.score + ' points · ' + escape(c.country) + ' · 2025 archive</p>' +
    '<h1>' + escape(c.name) + '</h1><blockquote class="tasting-note' + (marked ? ' marked' : '') + '"><button class="quote-mark" data-clip aria-label="Mark this tasting note" aria-pressed="' + marked + '"><span>' + note + '</span></button></blockquote>' +
    '<div class="story-actions"><button class="pencil" data-clip aria-pressed="' + marked + '">' + (marked ? 'Remove clipping' : '✎  Clip this tasting note') + '</button></div>' +
    '<details class="review"><summary>Read the full review</summary><dl>' + specs.map(([k,v]) => '<dt>' + k + '</dt><dd>' + escape(v) + '</dd>').join("") +
    '</dl>' + c.note.map(paragraph => '<p>' + escape(paragraph) + '</p>').join("") + '</details>';
}
function insidePages(day, available) {
  const inside = $("inside");
  // The winner occupies Thursday's front page. Earlier coverage provides the inside pages.
  const source = day.ranks.length === 1 ? days[2] : day;
  const others = source.ranks.filter(place => place !== rank);
  inside.hidden = !available;
  inside.replaceChildren();
  if (!available) return;
  const h2 = document.createElement("h2");
  h2.textContent = source === day ? "Also in this edition" : "From Wednesday’s edition";
  const columns = document.createElement("div");
  columns.className = "news-columns";
  for (const place of others) {
    const c = records.get(place);
    const a = document.createElement("a");
    a.href = urlFor("paper",place,true);
    a.innerHTML = '<div class="column-photo"><img loading="lazy" width="520" height="520" src="' + bandPhoto(place) + '" alt=""></div><div class="column-copy"><small>No. ' + place + ' · ' + escape(c.country) + '</small><h3>' + escape(c.name) +
      '</h3><p>' + escape(window.caTastingLine(c)) + '</p></div>';
    a.querySelector(".column-photo img").style.clipPath = bandMask(place);
    a.addEventListener("click", event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      go("paper",place,true);
      $("paper").scrollIntoView({ behavior:"instant", block:"start" });
      $("main").focus({preventScroll:true});
    });
    columns.append(a);
  }
  inside.append(h2,columns);
}
function drawPaper() {
  const index = dayOf(rank), day = days[index], live = index <= stage;
  dayButtons($("paperDays"),index,i => go(view === "room" ? "room" : "paper",lastRank.get(i) || days[i].ranks[0]));
  $("paper").classList.toggle("extra",index === 3);
  $("plateDate").textContent = day.name + ", December " + day.date;
  $("plateRanks").textContent = range(day);
  $("storyDay").textContent = index === 3 ? "Cigar of the Year" : "No. " + rank;
  $("ordinal").textContent = $("bandRank").textContent = rank;
  const plate = $("plate"), specimen = $("specimen"), [bg,ink] = live ? palette[rank-1] : ["#cac7b9","#656357"];
  plate.style.setProperty("--plate-bg",bg);
  plate.style.setProperty("--plate-ink",ink);
  plate.style.setProperty("--reveal",revealed ? 1 : 0);
  plate.classList.toggle("sealed",!live);
  $("mount").hidden = !live;
  if (live) { specimen.src = cutout(rank); placeSleeve($("mount"),records.get(rank)); }
  else specimen.removeAttribute("src");
  specimen.alt = revealed ? records.get(rank).name + ", 2025 archive photograph" : "";
  $("photoViews").hidden = !revealed;
  setPhotoView(revealed ? photoView : "profile");
  $("inspectTap").hidden = !revealed;
  $("pull").hidden = !live || revealed;
  $("pull").setAttribute("aria-label","Unband cigar No. " + rank);
  $("plateCue").textContent = view === "room" ? "Drag to look around · " + (revealed ? "Tap the cigar to enlarge" : live ? "Tap the band to reveal" : "Opens Dec. " + day.date) : !live ? "Opens Dec. " + day.date : revealed ? "2025 archive photograph" : "Tap or slide the numbered band";
  $("rankNav").replaceChildren(...day.ranks.map(place => {
    const b = document.createElement("button");
    b.textContent = "No. " + place;
    if (place === rank) b.setAttribute("aria-current","true");
    b.onclick = () => go("paper",place);
    return b;
  }));
  let html;
  if (!live) {
    html = '<h1>The sealed edition</h1><p class="dek">' + range(day) + ' will be published on ' + day.name + ', December ' + day.date +
      '.</p><button class="text-button" data-index>See the release calendar ↗</button>';
  } else if (revealed) {
    html = reviewMarkup(records.get(rank));
  } else {
    const title = index === 3 ? 'Cigar of the Year' : 'The ' + day.name + ' Edition';
    html = '<h1>' + title + '</h1><p class="blind-lead">From the editors’ blind tasting</p><blockquote class="blind-note">“' +
      escape(records.get(rank).blindExcerpt) + '”</blockquote><div class="story-actions"><button class="ink-button" data-unband>Unband No. ' + rank +
      ' <span aria-hidden="true">→</span></button><button class="text-button" data-direct>Read the review</button></div><p class="archive-credit">Tasting notes and photographs from the 2025 archive.</p>';
  }
  $("story").innerHTML = html;
  insidePages(day,live);
}
function restartInk() {
  if (motion.matches) return;
  const pages = $("pages");
  pages.classList.remove("turn");
  void pages.offsetWidth;
  pages.classList.add("turn");
}
function renderRoute(initial = false) {
  const lastView = view, previousRank = rank;
  const focusGroup = document.activeElement?.closest("#paperDays,#rankNav")?.id;
  const fromIndex = indexDialog.open;
  stage = stageFromURL();
  $("previewDay").value = stage < 0 ? "before" : days[stage].id;
  const next = address();
  const handoff = !initial && lastView === "cover" && next.view === "paper" && !fromIndex &&
    !motion.matches && stage >= 0 && press?.currentRank === next.rank
    ? { sheet:press.current, from:$("pressStage").getBoundingClientRect() } : null;
  const sameDesk = lastView && lastView !== "cover" && next.view !== "cover";
  if (!initial && lastView === "cover" && next.view === "paper" && !motion.matches && !fold && !fromIndex) fold = liftSheet($("coverSheet"));
  if (indexDialog.open) indexDialog.close();
  if ($("photoDialog").open) $("photoDialog").close();
  view = next.view; rank = next.rank; revealed = next.revealed && dayOf(rank) <= stage;
  if (revealed) identified.add(rank);
  $("cover").hidden = view !== "cover";
  $("paper").hidden = view === "cover";
  $("paper").classList.remove("peek");
  document.body.dataset.view = view;
  const active = {cover:"[data-cover]",paper:"[data-paper]",room:"[data-room]"};
  $("deskSize").textContent = view === "room" ? "Read this edition" : "Enter tasting room";
  $("deskSize").setAttribute("aria-expanded",String(view === "room"));
  for (const b of document.querySelectorAll(".deskbar button")) b.removeAttribute("aria-current");
  document.querySelector(".deskbar " + active[view]).setAttribute("aria-current","page");
  if (view === "cover") room?.hide();
  if (view === "cover") printCover();
  else { press?.stop(); pressModelKey = null; }
  if (rank !== previousRank || !sameDesk) photoView = "profile";
  if (view !== "cover") {
    lastRank.set(dayOf(rank),rank);
    drawPaper();
    showDesk().then(() => {
      if (handoff && view === "paper" && rank === next.rank) {
        const target = $("roomWorld").querySelector(".active-proof");
        if (target) carryProof(handoff.sheet,handoff.from,target.getBoundingClientRect());
      }
    });
    if (!sameDesk || rank !== previousRank) restartInk();
  }
  if (fold) { fold.finish(1); fold = null; }
  if (focusGroup && view === "paper") $(focusGroup).querySelector("[aria-current]")?.focus({ preventScroll:true });
  if (location.hash === "#index" || location.hash === "#gallery") {
    setIndexLayout(location.hash === "#gallery" ? "gallery" : "list");
    openIndex();
  }
  if (sameDesk && lastView !== view) $("viewport").scrollIntoView({block:"center",behavior:"instant"});
  if (!initial && !indexDialog.open && ((!sameDesk && lastView !== view) || fromIndex)) {
    window.scrollTo({ top: 0, behavior: "instant" });
    $("main").focus({preventScroll:true});
  }
}
function toggleClip() {
  if (dayOf(rank) > stage || !revealed) return;
  if (clipped.has(rank)) clipped.delete(rank);
  else clipped.add(rank);
  try { localStorage.setItem(storageKey,JSON.stringify([...clipped])); } catch { /* In-memory clippings still work. */ }
  const on = clipped.has(rank);
  $("story").querySelector(".tasting-note").classList.toggle("marked",on);
  for (const b of $("story").querySelectorAll("[data-clip]")) b.setAttribute("aria-pressed",String(on));
  $("story").querySelector(".pencil").textContent = on ? "Remove clipping" : "✎  Clip this tasting note";
}
function inspectPhoto(mode) {
  if (!revealed || dayOf(rank) > stage) return;
  const band = mode === "band", c = records.get(rank);
  const photo = $("inspectionPhoto");
  photo.src = band ? bandPhoto(rank) : cutout(rank);
  photo.alt = (band ? "Band close-up of " : "Full profile of ") + c.name;
  photo.style.clipPath = band ? bandMask(rank) : "none";
  $("photoDialog").classList.toggle("band-inspection",band);
  $("inspectionCaption").textContent = "No. " + rank + " · " + c.country + " · 2025 archive";
  for (const button of document.querySelectorAll("[data-inspect]")) button.setAttribute("aria-pressed",String(button.dataset.inspect === mode));
}
function openPhoto() {
  if (!revealed || dayOf(rank) > stage) return;
  $("photoTitle").textContent = records.get(rank).name;
  inspectPhoto(photoView);
  $("photoDialog").showModal();
  $("closePhoto").focus({preventScroll:true});
}
function setIndexLayout(layout) {
  indexLayout = layout;
  if (["#index","#gallery"].includes(location.hash)) {
    history.replaceState(history.state,"",location.pathname + location.search + (layout === "gallery" ? "#gallery" : "#index"));
  }
  indexDialog.classList.toggle("gallery",layout === "gallery");
  for (const b of document.querySelectorAll("[data-layout]")) b.setAttribute("aria-pressed",String(b.dataset.layout === layout));
  indexRows();
}
function indexRows() {
  const query = $("search").value.toLowerCase().trim().replace(/^#/,"");
  const list = $("rankList");
  list.replaceChildren();
  for (let i = 1; i <= 25; i++) {
    const index = dayOf(i), day = days[index], live = index <= stage;
    const c = live ? records.get(i) : null;
    const marked = live && clipped.has(i);
    const name = live ? c.name : "Opens " + day.name + ", Dec. " + day.date;
    if ($("clippingsOnly").checked && !marked) continue;
    if (query && !(String(i) === query || (name+" "+(c?.country || "")).toLowerCase().includes(query))) continue;
    const row = document.createElement("li");
    const button = document.createElement("button");
    button.className = "index-row";
    button.innerHTML = '<strong>' + i + '</strong><span>' + escape(name) + '</span><small>' + (live ? (marked ? 'Clipped ✎' : c.score + ' pts') : 'Sealed') + '</small>';
    if (indexLayout === "gallery" && live) {
      const photo = new Image();
      photo.className = "gallery-cigar";
      photo.loading = "lazy";
      photo.src = cutout(i);
      photo.alt = "";
      button.prepend(photo);
    }
    if (marked && $("clippingsOnly").checked) {
      const note = document.createElement("em"); note.textContent = window.caTastingLine(c); button.append(note);
    }
    button.onclick = () => go("paper",i,live);
    row.append(button);
    list.append(row);
  }
  $("noMatches").hidden = !!list.children.length;
}
indexDialog.addEventListener("close",() => {
  if (!indexDialog.open && ["#index","#gallery"].includes(location.hash))
    history.replaceState(history.state,"",location.pathname + location.search + urlFor(view,rank,revealed));
});
function openIndex() {
  if (indexDialog.open) return;
  indexRows();
  indexDialog.showModal();
  $("search").focus({preventScroll:true});
}
function unband() {
  if (revealed || dayOf(rank) > stage) return;
  const fromButton = $("story").contains(document.activeElement) || document.activeElement === $("pull");
  $("plate").classList.add("settling");
  go("paper",rank,true);
  if (fromButton) $("story").querySelector(".pencil")?.focus({preventScroll:true});
}

document.addEventListener("click", event => {
  const b = event.target.closest("button");
  if (!b) return;
  if (b.dataset.layout) setIndexLayout(b.dataset.layout);
  else if (b.id === "coverSpecimen") {
    if (dayOf(rank) <= stage) { go("paper",rank,true); openPhoto(); }
  }
  else if (b.id === "enlargePhoto" || b.id === "inspectTap") openPhoto();
  else if (b.id === "closePhoto") $("photoDialog").close();
  else if (b.dataset.inspect) inspectPhoto(b.dataset.inspect);
  else if (b.dataset.photo) setPhotoView(b.dataset.photo);
  else if (b.hasAttribute("data-index")) openIndex();
  else if (b.hasAttribute("data-close")) indexDialog.close();
  else if (b.hasAttribute("data-cover")) go("cover");
  else if (b.hasAttribute("data-room")) go("room",rank,revealed || identified.has(rank));
  else if (b.id === "deskSize") go(view === "room" ? "paper" : "room",rank,revealed);
  else if (b.hasAttribute("data-paper") || b.id === "unfold") go("paper",rank,revealed || (view === "cover" && identified.has(rank)));
  else if (b.hasAttribute("data-clip")) toggleClip();
  else if (b.hasAttribute("data-unband")) unband();
  else if (b.hasAttribute("data-direct")) {
    unband();
    const review = $("story").querySelector(".review"); review.open = true;
    review.querySelector("summary").focus();
  }
});
$("search").addEventListener("input",indexRows);
$("clippingsOnly").addEventListener("change",indexRows);
indexDialog.addEventListener("click",event => {
  if (event.target !== indexDialog) return;
  const r = indexDialog.getBoundingClientRect();
  if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) indexDialog.close();
});
$("previewDay").addEventListener("change",event => {
  const url = new URL(location.href);
  const id = event.target.value, selected = Math.max(0,dayIndex(id));
  url.searchParams.set("day",id);
  url.hash = urlFor(view,days[selected].ranks[0]);
  history.pushState(null,"",url);
  renderRoute();
});
$("prevWall").onclick = () => room?.turn(dayOf(rank)-1);
$("nextWall").onclick = () => room?.turn(dayOf(rank)+1);

$("prevProof").onclick = () => advanceProof(-1);
$("nextProof").onclick = () => advanceProof(1);
const pressStage = $("pressStage");
pressStage.addEventListener("keydown",event => {
  if (!["ArrowLeft","ArrowRight"].includes(event.key)) return;
  event.preventDefault();
  advanceProof(event.key === "ArrowRight" ? 1 : -1);
});
pressStage.addEventListener("pointerdown",event => {
  if (!event.isPrimary || event.button !== 0 || event.target.closest("#coverSpecimen") || dayOf(rank) > stage || days[dayOf(rank)].ranks.length < 2) return;
  pressDrag = {id:event.pointerId,x:event.clientX};
  pressStage.setPointerCapture(event.pointerId);
});
pressStage.addEventListener("pointermove",event => {
  if (pressDrag?.id === event.pointerId) press?.drag((event.clientX - pressDrag.x)/pressStage.clientWidth);
});
function releasePress(event) {
  if (pressDrag?.id !== event.pointerId) return;
  const delta = event.clientX - pressDrag.x;
  pressDrag = null;
  if (event.type === "pointerup" && Math.abs(delta) > 32) advanceProof(delta < 0 ? 1 : -1);
  else press?.settle();
}
for (const type of ["pointerup","pointercancel","lostpointercapture"]) pressStage.addEventListener(type,releasePress);

const pull = $("pull");
pull.addEventListener("pointerdown",event => {
  if (event.button !== 0 || !event.isPrimary) return;
  $("plate").classList.remove("settling");
  pullDrag = {id:event.pointerId,x:event.clientX,width:plateNode.getBoundingClientRect().width,progress:0};
  pull.setPointerCapture(event.pointerId);
});
pull.addEventListener("pointermove",event => {
  if (pullDrag?.id !== event.pointerId) return;
  pullDrag.progress = Math.max(0,Math.min(1,(event.clientX - pullDrag.x) / (pullDrag.width * .32)));
  $("plate").style.setProperty("--reveal",pullDrag.progress);
});
function settlePull(event) {
  if (pullDrag?.id !== event.pointerId) return;
  const progress = pullDrag.progress;
  pullDrag = null;
  $("plate").classList.add("settling");
  if (progress > .03) ignorePull = performance.now() + 320;
  if (event.type === "pointerup" && progress > .47) unband();
  else $("plate").style.setProperty("--reveal",revealed ? 1 : 0);
}
for (const type of ["pointerup","pointercancel","lostpointercapture"]) pull.addEventListener(type,settlePull);
pull.onclick = () => { if (performance.now() >= ignorePull) unband(); };

const corner = $("corner");
corner.onpointerdown = event => {
  if (motion.matches || !event.isPrimary || event.button !== 0 || cornerDrag) return;
  cornerDrag = { id:event.pointerId, x:event.clientX, y:event.clientY, progress:0 };
  corner.setPointerCapture(event.pointerId);
};
corner.onpointermove = event => {
  if (cornerDrag?.id !== event.pointerId) return;
  const travel = Math.max(cornerDrag.x-event.clientX,cornerDrag.y-event.clientY);
  if (travel <= 5 && !fold) return;
  if (!fold) {
    fold = liftSheet($("coverSheet"));
    drawPaper(); $("paper").hidden = false; $("paper").classList.add("peek");
  }
  cornerDrag.progress = Math.max(0,Math.min(.95,travel / Math.min(320,innerWidth*.60)));
  fold.pose(cornerDrag.progress);
};
function settleCorner(event) {
  if (cornerDrag?.id !== event.pointerId) return;
  const progress = cornerDrag.progress;
  cornerDrag = null;
  if (!fold) return;
  lastCorner = performance.now() + 450;
  if (event.type === "pointerup" && progress > .24) go("paper");
  else {
    fold.finish(0); fold = null;
    $("paper").hidden = true; $("paper").classList.remove("peek");
  }
}
for (const type of ["pointerup","pointercancel","lostpointercapture"]) corner.addEventListener(type,settleCorner);
corner.onclick = () => { if (performance.now() >= lastCorner) go("paper"); };

window.addEventListener("popstate",() => renderRoute());
renderRoute(true);
