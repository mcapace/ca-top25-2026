import { pad } from "../passage/catalog.js";
import { esc } from "../passage/html.js";
import { bandMask } from "../edition/band-mask.js";

const studio = new URL("./media/studio.webp", import.meta.url).href;
const smallStudio = new URL("./media/studio-small.webp", import.meta.url).href;

function profileDetails(cigar, bandURL) {
  const fractions = ["", "⅛", "¼", "⅜", "½", "⅝", "¾", "⅞"];
  const eighths = cigar.len * 8;
  const length = Number.isInteger(eighths)
    ? `${Math.floor(cigar.len)}${fractions[eighths % 8]}`
    : String(cigar.len);
  const facts = [
    ["Wrapper", cigar.wrapper],
    ["Binder", cigar.binder],
    ["Filler", cigar.filler],
    ["Made by", cigar.maker],
    ["2025 price", cigar.price == null ? "" : (cigar.cur || "$") + Number(cigar.price).toFixed(2)]
  ];
  return `<aside class="reader-profile" aria-labelledby="detailsTitle">
    <h2 id="detailsTitle">Cigar details</h2>
    <div class="profile-plate">
      <figure class="band-study"><img src="${bandURL}" alt="Detail of the ${esc(cigar.name)} band" style="clip-path:${bandMask(cigar.rank)}" width="650" height="650" loading="lazy" decoding="async"></figure>
      <dl class="measurements">
        ${cigar.len ? `<div><dt>Length</dt><dd aria-label="${esc(cigar.len)} inches">${esc(length)} <small>in.</small></dd></div>` : ""}
        ${cigar.ring ? `<div><dt>Ring gauge</dt><dd>${esc(cigar.ring)}</dd></div>` : ""}
      </dl>
    </div>
    <dl class="blend-facts">${facts
      .filter(([, value]) => value != null && value !== "")
      .map(([label, value]) => `<div><dt>${label}</dt><dd>${esc(value)}</dd></div>`)
      .join("")}</dl>
  </aside>`;
}

// Only the photographic layers travel. Both images keep their photographed orientation.
function enableDepth(root) {
  const frame = root.querySelector(".studio-portrait");
  const band = root.querySelector(".band-study");
  const view = document.getElementById("readerView");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const connection = navigator.connection;
  let request = 0;
  const clamp = (n, low, high) => Math.max(low, Math.min(n, high));
  function paint() {
    request = 0;
    const extent = document.documentElement.scrollHeight - innerHeight;
    view.style.setProperty("--read-progress", String(extent > 0 ? clamp(scrollY / extent, 0, 1) : 1));
    if (reduced.matches || connection?.saveData) {
      frame.style.removeProperty("--set-travel");
      frame.style.removeProperty("--cigar-lift");
      band.style.removeProperty("--band-travel");
      return;
    }
    const box = frame.getBoundingClientRect();
    const travel = Math.min(box.height * 0.058, Math.max(0, scrollY) * 0.17);
    frame.style.setProperty("--set-travel", travel.toFixed(2) + "px");
    frame.style.setProperty("--cigar-lift", (-travel * 0.24).toFixed(2) + "px");
    const detail = band.getBoundingClientRect();
    const offset = clamp((innerHeight * 0.5 - detail.top - detail.height * 0.5) * 0.07, -14, 14);
    band.style.setProperty("--band-travel", offset.toFixed(2) + "px");
  }
  function queue() {
    if (!request) request = requestAnimationFrame(paint);
  }
  const controller = new AbortController();
  const options = { passive: true, signal: controller.signal };
  window.addEventListener("scroll", queue, options);
  window.addEventListener("resize", queue, options);
  reduced.addEventListener("change", queue, options);
  connection?.addEventListener("change", queue, options);
  paint();
  return () => {
    controller.abort();
    cancelAnimationFrame(request);
    view.style.removeProperty("--read-progress");
  };
}

export function mountReview(root, cigar, next, photoURL, bandURL, tint) {
  const name = esc(cigar.name);
  const paragraphs = cigar.note
    .flatMap((text) => text.split(/\n\s*\n/))
    .map((text) => text.trim())
    .filter(Boolean);
  const size = cigar.name.length > 38 ? "long-title" : cigar.name.length > 20 ? "medium-title" : "";
  root.innerHTML = `<article class="cigar-review ${size}" style="--studio-color:${tint}" aria-labelledby="readerTitle">
    <header class="article-opener">
      <div class="article-title">
        <h1 id="readerTitle" tabindex="-1">${name}</h1>
        <p class="cigar-identity"><span class="review-rank">No. ${pad(cigar.rank)}</span>
          <span>${esc(cigar.country)}${cigar.strength ? `<i aria-hidden="true">·</i>${esc(cigar.strength)}` : ""}</span></p>
        ${cigar.rank === 1 ? '<p class="winner-credit">2025 Cigar of the Year</p>' : ""}
      </div>
      <figure class="studio-portrait">
        <div class="portrait-set">
          <img class="studio-surface" src="${studio}" srcset="${smallStudio} 760w, ${studio} 1550w" sizes="(max-width: 760px) 100vw, 55vw" alt="" width="1550" height="863" decoding="async">
          <span class="contact-shadow" aria-hidden="true"></span>
          <img class="portrait-cigar" src="${photoURL}" alt="Full profile of the ${name}" width="1600" height="400" fetchpriority="high" decoding="async">
        </div>
      </figure>
      <dl class="tasting-summary">
        <div class="review-score"><dt>Score</dt><dd>${esc(cigar.score)}</dd></div>
        ${cigar.flavors?.length ? `<div class="tasting-descriptors"><dt>Tasting notes</dt><dd><ul>${cigar.flavors.map((v) => `<li>${esc(v)}</li>`).join("")}</ul></dd></div>` : ""}
      </dl>
    </header>
    <div class="reading-spread">
      <section class="review-copy" aria-labelledby="reviewText">
        <h2 id="reviewText" tabindex="-1">The tasting</h2>
        ${cigar.by ? `<p class="review-byline">By ${esc(cigar.by)}</p>` : ""}
        <div class="editors-text">${paragraphs.map((p) => `<p>${esc(p)}</p>`).join("")}</div>
      </section>
      ${profileDetails(cigar, bandURL)}
    </div>
    <nav class="reading-end" aria-label="Continue reading">
      <a class="all-ranks" href="#rankings"><span class="reader-arrow leftward" aria-hidden="true"></span> All rankings</a>
      ${next ? `<a id="nextReview" class="next-review" href="#cigar-${next.rank}"><span class="next-caption">Next review <span>·</span> No. ${pad(next.rank)}</span><strong>${esc(next.name)}</strong><i class="reader-arrow" aria-hidden="true"></i></a>` : ""}
    </nav>
  </article>`;
  return enableDepth(root);
}
