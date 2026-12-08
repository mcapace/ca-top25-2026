import { esc } from "./html.js";
import { mediaURL } from "./media.js";
import { bandMask } from "../edition/band-mask.js";
import { renderTasting } from "./tasting-view.js";

export const days = [
  {
    id: "mon",
    name: "Monday",
    date: 21,
    ranks: [10, 9, 8],
    range: "Nos. 10, 9 & 8",
    color: "#312b1c55"
  },
  {
    id: "tue",
    name: "Tuesday",
    date: 22,
    ranks: [7, 6, 5],
    range: "Nos. 7, 6 & 5",
    color: "#4b241d55"
  },
  {
    id: "wed",
    name: "Wednesday",
    date: 23,
    ranks: [4, 3, 2],
    range: "Nos. 4, 3 & 2",
    color: "#2b382855"
  },
  {
    id: "thu",
    name: "Thursday",
    date: 24,
    ranks: [1],
    range: "No. 1",
    description: "Select the Cigar of the Year to read the review.",
    color: "#41281228"
  },
  {
    id: "fri",
    name: "Friday",
    date: 25,
    ranks: Array.from({ length: 15 }, (_, i) => 11 + i),
    range: "Nos. 11–25",
    description: "Move through five trays, three cigars at a time.",
    color: "#34291c60"
  }
];
export const records = new Map(window.CA_TOP25.map((record) => [record.rank, record]));
export const dayOf = (rank) => days.findIndex((day) => day.ranks.includes(rank));
export const pad = (value) => String(value).padStart(2, "0");
export const profile = (rank) => mediaURL("assets/" + (rank <= 2 ? "hi/" : "") + "k" + rank + ".webp");
const band = (rank) => mediaURL("assets/" + (rank <= 2 ? "hi/" : "") + "b" + rank + ".webp");
export const released = (day, preview) => preview === null || day <= preview;
export const completed = (preview) => preview === null || preview === days.length - 1;
export function rangeOf(day) {
  const low = Math.min(...day.ranks),
    high = Math.max(...day.ranks);
  return low === high ? "No. " + low : low + "–" + high;
}
export function doorPlate(day, preview, open) {
  const archive = preview === null;
  const first = day.ranks[0],
    last = day.ranks.at(-1);
  const ranks = first === last ? String(first) : completed(preview) ? rangeOf(day) : first + "–" + last;
  const face = archive
    ? `<span class="plate-main archive-ranks"><span aria-hidden="true">#</span><b>${ranks}</b></span>`
    : `<time class="plate-main" datetime="2026-12-${day.date}"><b>${day.date}</b><span>Dec</span></time>`;
  return `<span class="door-plate${open ? "" : " is-sealed"}">${face}<span class="plate-day">${day.name}</span>
    ${archive ? "" : `<span class="plate-foot"><span>#${ranks}</span><span class="plate-state">${open ? "Open" : "Sealed"}</span></span>`}</span>`;
}
export function orderedDays(preview) {
  const order = days.map((_, index) => index);
  return completed(preview)
    ? order.sort((a, b) => Math.min(...days[a].ranks) - Math.min(...days[b].ranks))
    : order;
}
export function scorePlate(score) {
  return `<span class="rating-plate" role="img" aria-label="Score ${Number(score)}"><span class="plate-number" aria-hidden="true">${Number(score)}</span></span>`;
}
export function readPreview() {
  const value = new URL(location.href).searchParams.get("day");
  if (value === "before") return -1;
  const index = days.findIndex((day) => day.id === value);
  return index < 0 ? null : index;
}

export function createCabinet(day, index, preview) {
  const open = released(index, preview);
  const article = document.createElement("section");
  article.className = "cabinet" + (open ? "" : " sealed");
  article.dataset.day = day.id;
  article.dataset.order = completed(preview) ? "rank" : "release";
  article.style.setProperty("--stain", day.color);
  article.setAttribute("aria-label", day.name + "’s cabinet, " + day.range);
  article.inert = true;
  if (day.id === "thu") {
    buildWinner(article, day, open, preview);
    return article;
  }
  let description = day.description || "Select a cigar for its rating and tasting notes.";
  if (preview !== null) description = open ? "Rehearsing this release with the 2025 cigars." : "";
  const heading = completed(preview) ? "Nos. " + rangeOf(day) : day.name + "’s<br> cabinet";
  const subhead = completed(preview) ? day.name + "’s cabinet" : day.range;
  article.innerHTML = `<div class="cab-copy"><h2>${heading}</h2><p class="range">${subhead}</p>
    ${preview !== null && open ? `<time class="cab-date" datetime="2026-12-${day.date}">December ${day.date}</time>` : ""}
    ${description ? `<p class="description">${description}</p>` : ""}</div>
    <div class="case-wrap"><div class="case">
    ${open ? `<div class="shelf"></div><div class="case-foot"></div>` : `<div class="sealed-message">${doorPlate(day, preview, open)}</div>`}
    <div class="door" aria-hidden="true"></div></div></div>`;
  return article;
}
function winnerObject(interior, latch, plate = "") {
  return `<div class="winner-object"><div class="winner-inside">${interior}</div>
    <div class="winner-leaf left-leaf" aria-hidden="true"></div><div class="winner-leaf right-leaf" aria-hidden="true"></div>${latch}${plate}</div>`;
}
function buildWinner(article, day, available, preview) {
  article.classList.add("winner-cabinet");
  const edition = preview === null ? "2025 Cigar of the Year" : "Thursday · No. 1";
  const link = "#reveal/" + day.ranks[0];
  const seal = '<span class="winner-latch" aria-hidden="true">1</span>';
  const latch = available
    ? `<a class="latch-target" href="${link}" aria-label="Turn the brass latch and open the humidor">${seal}</a>`
    : `<span class="latch-target" aria-hidden="true">${seal}</span>`;
  article.innerHTML = `<div class="cab-copy winner-copy"><h2>The winner’s<br> humidor</h2><p class="range">${edition}</p>
    <p class="description">${available ? "Turn the brass latch to reveal the cigar." : "The doors open December " + day.date + ", 2026."}</p>
    ${available ? `<div class="winner-actions"><a class="action glass-action" href="${link}">Open the humidor <span class="cta-icon" aria-hidden="true"><i class="ui-arrow"></i></span></a></div>` : ""}</div>
    <div class="case-wrap winner-wrap">${winnerObject("", latch, preview !== null ? `<div class="winner-date">${doorPlate(day, preview, available)}</div>` : "")}</div>`;
}
export function winnerReveal() {
  const c = records.get(1),
    name = esc(c.name);
  const pick = `<a class="winner-pick" href="#review/1" data-read-winner aria-label="Read the review of ${name}"><img src="${profile(1)}" alt="${name}" width="1600" height="400"></a>`;
  const opening = `<div class="feature-viewport"><div class="feature-scene">
      <div class="feature-lounge" aria-hidden="true"></div><div class="feature-velvet" aria-hidden="true"></div>
      <div class="feature-rig"><div class="feature-shell">${winnerObject(pick, '<span class="latch-target" aria-hidden="true"><span class="winner-latch">1</span></span>')}</div>
        <div class="flight-rest" aria-hidden="true"><div class="feature-flight"><img src="${profile(1)}" width="1600" height="400" alt=""><div class="flight-model"></div></div></div>
      </div>
      <div class="feature-dock" aria-hidden="true"></div>
    </div></div>
    <header class="feature-intro"><div class="feature-intro-copy">
      <h2 id="panelTitle">${name}</h2>
      <div class="winner-credit"><span class="winner-score" role="img" aria-label="Score ${c.score}">${c.score}</span>
        <div><p>2025 Cigar of the Year</p><p>${esc(c.country)} · ${esc(c.strength)}</p></div></div>
      <a class="story-cue" href="#review/1" data-read-winner><span aria-hidden="true">↓</span> Scroll to the review</a>
    </div></header>`;
  return tasting(1, opening);
}
export function fillTray(article, index, tray) {
  const day = days[index],
    shelf = article.querySelector(".shelf");
  if (!shelf || shelf.dataset.tray === String(tray)) return;
  shelf.dataset.tray = tray;
  const ranks = article.dataset.order === "rank" ? [...day.ranks].sort((a, b) => a - b) : day.ranks;
  shelf.innerHTML = ranks
    .slice(tray * 3, tray * 3 + 3)
    .map((rank) => {
      const c = records.get(rank);
      return `<a class="specimen" href="#review/${rank}" aria-label="Open tasting, No. ${rank}, ${esc(c.name)}, ${c.score} points">
      <img src="${profile(rank)}" alt="" width="1400" height="350" decoding="async" draggable="false">
      <span class="spec-label"><b>No. ${pad(rank)}</b><strong>${esc(c.name)}</strong>${scorePlate(c.score)}<i aria-hidden="true">↗</i></span></a>`;
    })
    .join("");
  if (day.ranks.length <= 3) return;
  const foot = article.querySelector(".case-foot");
  foot.classList.add("trays");
  foot.innerHTML = `<button type="button" data-tray="-1" aria-label="Previous tray" ${tray === 0 ? "disabled" : ""}>←</button>
    <span class="tray-status">Tray ${tray + 1} / 5</span><button type="button" data-tray="1" aria-label="Next tray" ${tray === 4 ? "disabled" : ""}>→</button>`;
}
export function gallery(preview) {
  return `<section class="panel-wrap gallery-page"><div class="panel-intro"><div><h2 id="panelTitle" class="panel-title">Top 25 gallery</h2>
    <p class="panel-text">${completed(preview) ? "The complete 2025 rankings, from No. 1 to No. 25." : "Published 2025 photographs, shown on the 2026 release schedule."}</p></div>
    <label class="search"><span aria-hidden="true">⌕</span><input id="search" type="search" placeholder="Find a cigar, country or rank" aria-label="Find a cigar, country or rank"></label></div>
    <div id="results"></div></section>`;
}
export function galleryResults(preview, query) {
  const clean = (value) =>
    String(value)
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();
  const term = clean(query).trim();
  const match = (rank) => {
    if (!term) return true;
    const c = records.get(rank);
    if (!c) return false;
    if (/^#?\d+$/.test(term)) return Number(term.replace("#", "")) === rank;
    return clean(c.name + " " + c.country).includes(term);
  };
  const grid = (ranks) =>
    '<div class="gallery-grid">' +
    ranks
      .map((rank) => {
        const c = records.get(rank);
        return `<a class="gallery-tile" data-day="${days[dayOf(rank)].id}" href="#review/${rank}"><img src="${profile(rank)}" loading="lazy" alt="" width="1400" height="350">
      <span class="gallery-line"><span class="tile-identity"><strong>${esc(c.name)}</strong><small>No. ${rank} · ${esc(c.country)}</small></span>${scorePlate(c.score)}</span></a>`;
      })
      .join("") +
    "</div>";
  const empty = '<p class="panel-text" role="status">No released cigars match this search.</p>';
  if (completed(preview)) {
    const ranks = [...records.keys()].sort((a, b) => a - b).filter(match);
    return ranks.length ? grid(ranks) : empty;
  }
  return (
    days
      .map((day, index) => {
        const open = released(index, preview);
        if (!open && term) return "";
        const ranks = day.ranks.filter(match);
        if (!ranks.length) return "";
        return `<section class="gallery-group" data-day="${day.id}"><h3>${day.name}’s cabinet</h3>${open ? grid(ranks) : `<p class="locked-row">${day.range} · Opens December ${day.date}</p>`}</section>`;
      })
      .join("") || empty
  );
}
export function releaseWeek(preview) {
  const base = location.pathname;
  return `<section class="panel-wrap week-layout"><div><h2 class="panel-title" id="panelTitle">Release week</h2>
    <p class="panel-text">A cabinet opens each day from December 21 to 25, 2026. Rehearse the releases with the published 2025 cigars.</p>
    <p class="week-state">${preview === null ? "Viewing the complete 2025 archive" : preview < 0 ? "Rehearsing before the first release" : "Rehearsing " + days[preview].name + "’s release"}</p>
    <div class="week-controls"><a href="${base}#lounge" class="text-link">Complete 2025 archive</a><a href="?day=before#lounge" class="text-link">Before launch</a></div></div>
    <ol class="week-list">${days
      .map(
        (
          day,
          i
        ) => `<li><a href="?day=${day.id}#room/${day.id}" aria-label="Preview ${day.name}, December ${day.date}, ${day.range}"><span class="date-num">${day.date}</span>
      <span><strong class="week-day">${day.name}</strong><span class="week-ranks">${day.range}${i === 3 ? " · Cigar of the Year" : ""}</span></span><span class="go" aria-hidden="true">↗</span></a></li>`
      )
      .join("")}</ol></section>`;
}
export function tasting(rank, opening = "") {
  return renderTasting(
    records.get(rank),
    days[dayOf(rank)],
    profile(rank),
    band(rank),
    bandMask(rank),
    opening
  );
}
