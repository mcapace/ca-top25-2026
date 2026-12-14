import { mediaURL } from "./media.js";
import { sponsor } from "./partners.js";
import { esc } from "./html.js";
import { live, pad, records, year } from "./catalog.js";

export function hasFilm(cigar) {
  return cigar && cigar.rank <= 10 && /^[\w]{8}$/.test(cigar.video || "") &&
    /^[\w]{8}$/.test(cigar.player || "lzLQn5xD");
}
export function films() {
  return [...records.values()].filter(hasFilm).sort((a, b) => a.rank - b.rank);
}
function runtime(c) {
  if (!c.duration) return "";
  const seconds = Math.round(c.duration);
  return Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");
}
const poster = (c) => year === 2025 ? mediaURL("editions/2025/films/" + pad(c.rank) + ".webp") : `https://cdn.jwplayer.com/v2/media/${c.video}/poster.jpg?width=720`;
export function screen(c) {
  if (!hasFilm(c)) return "";
  return `<div class="film-screen"><button type="button" data-play="${c.rank}" aria-label="Play the film about ${esc(c.name)}">
    <img src="${poster(c)}" alt="" loading="lazy" width="1280" height="720"><span class="film-play" aria-hidden="true"></span></button></div>`;
}

export function mountFilm(button) {
  const c = records.get(Number(button.dataset.play));
  if (!hasFilm(c)) return;
  const frame = document.createElement("iframe");
  frame.title = "Cigar Aficionado film · " + c.name;
  frame.allow = "autoplay; fullscreen; encrypted-media; picture-in-picture";
  frame.allowFullscreen = true;
  const player = c.video + "-" + (c.player || "lzLQn5xD");
  if (window.CA_ASSETS?.["passage/player.html"]) {
    frame.name = player;
    frame.srcdoc = window.CA_ASSETS["passage/player.html"];
  } else frame.src = "/passage/player.html#" + player;
  button.replaceWith(frame);
  frame.focus();
}

export function filmSource(c) {
  return `<a class="film-source" href="https://www.cigaraficionado.com/video/${c.video}" target="_blank" rel="noopener">Watch on Cigar Aficionado <i class="ui-arrow" aria-hidden="true"></i></a>`;
}

export function screeningRoom(rank) {
  const list = films();
  const current = list.find((c) => c.rank === rank) || list[0];
  const seats = list.map((c) => `<li><a href="#films/${c.rank}" ${c === current ? 'aria-current="true"' : ""}><span class="film-number">${pad(c.rank)}</span><span>${esc(c.name)}</span><span class="film-time">${runtime(c) || "▷"}</span></a></li>`).join("");
  return `<section class="screening-room panel-wrap"><div class="cinema-head"><h2 class="panel-title" id="panelTitle">Top 10 films</h2><div class="cinema-credit"><span>${year} collection</span>${sponsor()}</div></div>
    ${current ? `<div class="cinema-layout"><div class="cinema-feature">${screen(current)}<div class="film-caption"><div><span>No. ${pad(current.rank)}</span><h3>${esc(current.name)}</h3></div><a href="#review/${current.rank}">Read the review ↗</a></div>${filmSource(current)}</div>
    <nav aria-label="Choose a Top 10 film"><ol class="film-list">${seats}</ol></nav></div>` :
    live ? '<p class="panel-text">The films arrive with the Top 10 reviews, beginning Monday, December 14.</p><a class="text-link" href="#week">View release week ↗</a>' :
    '<p class="panel-text">The archive films are unavailable.</p><a class="text-link" href="#gallery">Browse the rankings ↗</a>'}</section>`;
}
