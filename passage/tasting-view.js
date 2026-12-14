import { year, records, cabinetHash, classicUrl } from "./catalog.js";
import { screen, hasFilm, filmSource } from "./films.js";
import { sponsor, retailerLink } from "./partners.js";
import { adSlot } from "./flex-ads.js";
import { esc } from "./html.js";
import { enableWinnerDepth } from "./winner-depth.js";

const sentenceReader =
  typeof Intl.Segmenter === "function" ? new Intl.Segmenter("en", { granularity: "sentence" }) : null;

function sentences(text) {
  if (sentenceReader) return Array.from(sentenceReader.segment(text), ({ segment }) => segment.trim());
  return text.split(/(?<=[.!?])\s+(?=[A-Z“])/).map((sentence) => sentence.trim());
}

function tastingNotes(record, paragraphs) {
  const excerpt = window.caTastingLine(record);
  const preferred = sentences(excerpt);
  const candidates = [...preferred, ...paragraphs.flatMap(sentences)];
  const notes = [];
  for (const flavor of record.flavors || []) {
    const term = flavor.toLocaleLowerCase("en");
    const sentence = candidates.find(
      (s) => s.toLocaleLowerCase("en").includes(term) && paragraphs.some((p) => p.includes(s))
    );
    if (!sentence) continue;
    const index = paragraphs.findIndex((p) => p.includes(sentence));
    const offset = sentence.toLocaleLowerCase("en").indexOf(term);
    notes.push({
      flavor,
      index,
      start: paragraphs[index].indexOf(sentence) + offset,
      length: term.length
    });
  }
  return { excerpt, notes };
}

function specGroup(title, values) {
  const rows = values.filter(([, value]) => value != null && value !== "");
  if (!rows.length) return "";
  return `<section class="spec-group"><h4>${title}</h4><dl>${rows.map(([name, value]) => `<div><dt>${name}</dt><dd>${esc(value)}</dd></div>`).join("")}</dl></section>`;
}

function photos(c, profileURL, bandURL, mask) {
  const name = esc(c.name);
  return `<div class="review-photo" data-rank="${c.rank}">
    <img class="profile-shot" src="${profileURL}" alt="Full profile of ${name}" width="1400" height="350">
    ${bandURL ? `<div class="band-view" hidden><img data-src="${bandURL}" style="clip-path:${mask}" alt="Close-up of the original ${name} band" width="520" height="520"></div>` : ""}
    <div class="turn-view" hidden><div class="model-stage"></div>
      <label class="turn-control">Tilt <input type="range" min="-16" max="16" value="0" step="1" aria-label="Tilt the photographed cigar in 3D"></label></div>
    <div class="photo-tools"><div class="photo-switch" role="group" aria-label="Inspect the cigar">
      <button type="button" data-photo="profile" aria-pressed="true">Full cigar</button><button type="button" data-photo="model" aria-pressed="false" hidden>Tilt in 3D</button>${bandURL ? '<button type="button" data-photo="band" aria-pressed="false">Band detail</button>' : ""}
    </div></div></div>`;
}

export function renderTasting(c, day, profileURL, bandURL, mask, opening = "") {
  const paragraphs = c.note
    .flatMap((p) => p.split(/\n\s*\n/))
    .map((p) => p.trim())
    .filter(Boolean);
  const { excerpt, notes } = tastingNotes(c, paragraphs);
  const price = c.priceText || (c.price == null ? null : (c.cur || "$") + Number(c.price).toFixed(2));
  const rankLabel = c.rank === 1 ? year + " Cigar of the Year" : "No. " + c.rank + " of " + year;
  const inspector = photos(c, profileURL, bandURL, mask);
  const buy = retailerLink(c);
  const hero =
    opening ||
    `<header class="review-hero">${bandURL ? `<div class="hero-imprint" aria-hidden="true"><img src="${bandURL}" alt="" width="520" height="520" style="clip-path:${mask}"></div>` : ""}<div class="review-top"><div class="review-copy">
    <h2 id="panelTitle">${esc(c.name)}</h2><p class="review-rank">${rankLabel}</p>
    <div class="rating-summary">
      <div class="rating-dial" role="img" aria-label="Score ${c.score}" style="--score-arc:${Number(c.score) * 2.7}deg">
        <span class="dial-scale" aria-hidden="true"></span><span class="score" aria-hidden="true">${c.score}</span></div>
      <dl class="rating-facts"><div><dt>Origin</dt><dd>${esc(c.country || "—")}</dd></div>
      ${c.strength ? `<div><dt>Strength</dt><dd>${esc(c.strength)}</dd></div>` : ""}</dl>
    </div></div>${inspector}${buy}</div></header>`;
  const spread = `<div class="reading-spread">
        <aside class="tasting-margin" aria-labelledby="notesTitle">
          ${opening || !bandURL ? "" : `<div class="band-imprint" aria-hidden="true"><img src="${bandURL}" loading="lazy" alt="" width="520" height="520" style="clip-path:${mask}"></div>`}
          <h3 id="notesTitle">Tasting notes</h3>
          ${notes.length ? `<ul class="flavor-list">${notes.map((n) => `<li><button type="button" data-passage-index="${n.index}" data-start="${n.start}" data-length="${n.length}" aria-label="Find ${esc(n.flavor)} in the review">${esc(n.flavor)}</button></li>`).join("")}</ul>` : `<p class="tasting-excerpt">“${esc(excerpt)}”</p>`}
          ${adSlot("review", "sidebox_1")}
        </aside>
        <section class="story-text" aria-labelledby="storyTitle"><h3 id="storyTitle" tabindex="-1">The review</h3>
          <div class="story-credit">${c.by ? "By " + esc(c.by) + ' <i aria-hidden="true">/</i> ' : ""}${Math.max(1, Math.ceil(paragraphs.join(" ").split(/\s+/).length / 215))} min read</div>
          ${paragraphs.map((p, i) => `<p data-passage="${i}" tabindex="-1">${esc(p)}</p>`).join("")}</section>
      </div>`;
  const movie = hasFilm(c);
  const chapters = `<nav class="story-chapters" aria-label="Jump within this review"><button type="button" data-chapter="storyTitle">The review</button>
    ${movie ? '<button type="button" data-chapter="filmTitle"><span aria-hidden="true">▷</span> Watch the film</button>' : ""}
    <button type="button" data-chapter="specsTitle">Cigar details</button>${opening ? buy : ""}</nav>`;
  const clip = movie ? `<section class="review-cinema" aria-labelledby="filmTitle"><div class="film-heading"><h3 id="filmTitle" tabindex="-1">The film</h3><a href="#films/${c.rank}">All Top 10 films <i class="ui-arrow" aria-hidden="true"></i></a></div>
    ${screen(c)}<div class="film-caption"><p>No. ${String(c.rank).padStart(2, "0")} · ${esc(c.name)}</p>${filmSource(c)}</div></section>` : "";
  const offer = buy ? `<div class="retailer-product">
    <img src="${profileURL}" alt="" width="800" height="200" loading="lazy">
    <div><strong>${esc(c.name)}</strong>${c.dimensions ? `<span>${esc(c.dimensions)}</span>` : ""}</div>
  </div>` : "";
  const order = [...records.values()].sort((a,b) => a.rank - b.rank);
  const next = order[(order.findIndex((item) => item.rank === c.rank) + 1) % order.length];
  return `<article class="review${opening ? " winner-feature" : ""}" aria-label="${esc(c.name)} review">
    ${opening ? `<div class="winner-theater">${hero}<div class="feature-reading">${chapters}${spread}</div></div>` : hero}
    <div class="reader"><div class="reader-inner">${opening ? "" : chapters}${adSlot("review", "billboard_1")}${opening ? "" : spread}${clip}
      <section class="specs-panel" aria-labelledby="specsTitle"><h3 id="specsTitle" tabindex="-1">Cigar details</h3>
        <div class="spec-groups">${specGroup("The blend", [
          ["Wrapper", c.wrapper],
          ["Binder", c.binder],
          ["Filler", c.filler]
        ])}${specGroup("Size &amp; origin", [
          ["Length", c.len ? c.len + " inches" : null],
          ["Ring gauge", c.ring],
          ["Dimensions", c.len && c.ring ? null : c.dimensions],
          ["Strength", c.strength],
          ["Country", c.country],
          ["Made by", c.maker],
          ["Price in " + year, price]
        ])}</div></section>
      ${year === 2026 ? `<aside class="review-partner" aria-label="2026 presenting sponsor">${sponsor(Boolean(buy))}${offer}${buy}</aside>` : ""}
      ${opening ? `<section class="reveal-inspection" aria-label="Inspect ${esc(c.name)}">${inspector}</section>` : ""}
      ${adSlot("review", "sidebox_3")}
      <footer class="reader-footer"><a href="${cabinetHash(day)}/${c.rank}">View this cabinet <i class="ui-arrow" aria-hidden="true"></i></a>
        <a href="${esc(classicUrl(c))}">Original review <i class="ui-arrow" aria-hidden="true"></i></a>
        ${next && next.rank !== c.rank ? `<a href="#review/${next.rank}">Next review · No. ${next.rank} →</a>` : ""}</footer>
    </div></div></article>`;
}

export function enableTasting(panel) {
  const review = panel.querySelector(".review");
  const scene = panel.querySelector(".review-hero");
  const winner = panel.querySelector(".winner-theater");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const still = () => reduced.matches || navigator.connection?.saveData;
  const depth = winner && enableWinnerDepth(panel, winner, reduced);
  let frame = 0;
  let last = -1;

  function paint() {
    frame = 0;
    const distance = still() ? 0 : Math.min(Math.max(panel.scrollTop, 0), scene.offsetHeight);
    if (last === distance) return;
    last = distance;
    scene.style.setProperty("--back-drift", (distance * 0.52).toFixed(1) + "px");
    scene.style.setProperty("--object-drift", (distance * 0.24).toFixed(1) + "px");
  }
  function schedulePaint() {
    if (!frame) frame = requestAnimationFrame(paint);
  }
  function readPassage(event) {
    const chapter = event.target.closest("[data-chapter]");
    if (chapter) {
      const section = review.querySelector("#" + chapter.dataset.chapter);
      section.focus({ preventScroll: true });
      section.scrollIntoView({ block: "start", behavior: still() ? "instant" : "smooth" });
      return;
    }
    const button = event.target.closest("[data-passage-index]");
    if (!button) return;
    const previous = review.querySelector(".story-text mark");
    if (previous) previous.replaceWith(previous.textContent);
    const para = review.querySelector('[data-passage="' + button.dataset.passageIndex + '"]');
    const text = para.textContent;
    const start = Number(button.dataset.start),
      end = start + Number(button.dataset.length);
    const mark = document.createElement("mark");
    mark.textContent = text.slice(start, end);
    para.replaceChildren(text.slice(0, start), mark, text.slice(end));
    para.focus({ preventScroll: true });
    mark.scrollIntoView({ block: "center", behavior: still() ? "instant" : "smooth" });
  }
  review.addEventListener("click", readPassage);
  if (scene) {
    panel.addEventListener("scroll", schedulePaint, { passive: true });
    reduced.addEventListener("change", schedulePaint);
    paint();
  }
  return () => {
    depth?.();
    cancelAnimationFrame(frame);
    panel.removeEventListener("scroll", schedulePaint);
    reduced.removeEventListener("change", schedulePaint);
    review.removeEventListener("click", readPassage);
  };
}
