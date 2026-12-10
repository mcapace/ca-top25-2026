import { esc } from "./html.js";
import { days, records, dayOf, pad, profile, band, released, completed, year, live } from "./catalog.js";
export { days, records, dayOf, pad, profile, released, completed, readPreview } from "./catalog.js";
import { bandMask } from "../edition/band-mask.js";
import { sponsor } from "./partners.js";
import { adSlot } from "./flex-ads.js";
import { films } from "./films.js";
import { renderTasting } from "./tasting-view.js";

export function rangeOf(day) {
  const low = Math.min(...day.ranks),
    high = Math.max(...day.ranks);
  return low === high ? "No. " + low : low + "–" + high;
}
export function doorPlate(day, preview, open) {
  const archive = preview === null || (live && completed(preview));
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
  if (preview !== null && !open) description = "Opens with the official December " + day.date + " release.";
  if (!live && preview !== null && open) description = "Release preview with the published 2025 cigars.";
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
  const edition = available ? year + " Cigar of the Year" : "Thursday · No. 1";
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
        <div><p>${year} Cigar of the Year</p><p>${[c.country, c.strength].filter(Boolean).map(esc).join(" · ")}</p></div></div>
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
      if (!c) return `<div class="specimen pending-specimen"><span>No. ${pad(rank)} · Awaiting publication</span></div>`;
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
  let description = "The 2026 rollout, illustrated with published 2025 photographs.";
  if (completed(preview)) description = "The complete " + year + " rankings, from No. 1 to No. 25.";
  else if (live) {
    description = records.size ? records.size + " of 25 reviews published."
      : "The countdown begins December 14. Each cabinet opens as its reviews are published.";
    if (window.CA_EDITION_UNAVAILABLE) description = "The latest reviews could not be loaded. See the official edition below.";
  }
  return `<section class="panel-wrap gallery-page"><div class="panel-intro"><div><h2 id="panelTitle" class="panel-title">Top 25 gallery</h2>
    <p class="panel-text">${description}</p></div>
    <label class="search"><span aria-hidden="true">⌕</span><input id="search" type="search" placeholder="Find a cigar, country or rank" aria-label="Find a cigar, country or rank"></label></div>
    <div class="gallery-tools"><a class="text-link" href="#week">Release calendar ↗</a>${films(preview).length ? '<a class="text-link" href="#films">Top 10 films ▷</a>' : ""}</div>
    ${adSlot("index", "billboard_1")}<div id="results"></div>${adSlot("index", "leaderboard_3")}${editionLinks()}</section>`;
}
export function galleryResults(preview, query) {
  const clean = (value) =>
    String(value)
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();
  const term = clean(query).trim();
  const match = (rank) => {
    const c = records.get(rank);
    if (!c) return false;
    if (!term) return true;
    if (/^#?\d+$/.test(term)) return Number(term.replace("#", "")) === rank;
    return clean(c.name + " " + (c.country || "")).includes(term);
  };
  const grid = (ranks) =>
    '<div class="gallery-grid">' +
    ranks
      .map((rank) => {
        const c = records.get(rank);
        return `<a class="gallery-tile" data-day="${days[dayOf(rank)].id}" href="#review/${rank}"><img src="${profile(rank)}" loading="lazy" alt="" width="1400" height="350">
      <span class="gallery-line"><span class="tile-identity"><strong>${esc(c.name)}</strong><small>No. ${rank}${c.country ? " · " + esc(c.country) : ""}</small></span>${scorePlate(c.score)}</span></a>`;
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
        if (!ranks.length && (term || open)) return "";
        return `<section class="gallery-group" data-day="${day.id}"><h3>${day.name}’s cabinet</h3>${open ? grid(ranks) : `<p class="locked-row">${day.range} · Opens December ${day.date}</p>`}</section>`;
      })
      .join("") || empty
  );
}
export function editionLinks() {
  return `<footer class="edition-links">${sponsor()}<nav aria-label="Editions"><a href="${live ? "/2025/" : "/"}">${live ? "Explore the 2025 archive" : "Visit the 2026 beta"} ↗</a><a href="https://www.cigaraficionado.com/top25/${year}" target="_blank" rel="noopener">Official ${year} rankings ↗</a></nav></footer>`;
}
export function releaseWeek(preview) {
  const archive = !live && preview === null;
  const state = window.CA_EDITION_UNAVAILABLE ? "Visit the official edition for the latest published reviews." : live
    ? records.size + " of 25 cigars published"
    : archive ? "You’re viewing the complete 2025 collection." : "Previewing the 2026 release order with the 2025 cigars.";
  return `<section class="panel-wrap release-page"><div class="week-layout"><div><h2 class="panel-title" id="panelTitle">Release week</h2>
    <p class="panel-text">December 14–18, 2026. Count down to the Cigar of the Year on Thursday. The remaining fifteen follow on Friday.</p>
    <p class="week-state">${state}</p><div class="week-controls">${live ? '<a href="/2025/" class="text-link">Explore last year’s cabinets ↗</a>' : '<a href="/#week" class="text-link">See the live 2026 schedule ↗</a>'}</div></div>
    <ol class="week-list">${days.map((day, index) => {
      const open = released(index, preview);
      const link = live ? "#room/" + day.id : "?day=" + day.id + "#room/" + day.id;
      return `<li><a href="${link}"><time class="date-num" datetime="2026-12-${day.date}"><small>Dec</small> ${day.date}</time>
        <span><strong class="week-day">${day.name}</strong><span class="week-ranks">${day.range}${index === 3 ? " · Cigar of the Year" : ""}</span></span>
        <span class="week-status">${live ? (open ? "Open" : "Sealed") : "Preview"}</span></a></li>`;
    }).join("")}</ol></div>${editionLinks()}</section>`;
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
