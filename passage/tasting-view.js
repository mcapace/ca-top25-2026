import { esc } from "./html.js";
import { selectionLens } from "./optics.js";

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
      sentence,
      index,
      offset,
      start: paragraphs[index].indexOf(sentence) + offset,
      length: term.length
    });
  }
  return { excerpt, notes };
}

function quoteWithMark(note) {
  const { sentence, offset, length } = note;
  return (
    esc(sentence.slice(0, offset)) +
    "<mark>" +
    esc(sentence.slice(offset, offset + length)) +
    "</mark>" +
    esc(sentence.slice(offset + length))
  );
}

function specGroup(title, values) {
  const rows = values.filter(([, value]) => value != null && value !== "");
  if (!rows.length) return "";
  return `<section class="spec-group"><h3>${title}</h3><dl>${rows.map(([name, value]) => `<div><dt>${name}</dt><dd>${esc(value)}</dd></div>`).join("")}</dl></section>`;
}

function photos(c, profileURL, bandURL, mask) {
  const name = esc(c.name);
  return `<div class="review-photo" data-rank="${c.rank}">
    <img class="profile-shot" src="${profileURL}" alt="Full profile of ${name}" width="1400" height="350">
    <div class="band-view" hidden><img data-src="${bandURL}" style="clip-path:${mask}" alt="Close-up of the original ${name} band" width="520" height="520"></div>
    <div class="turn-view" hidden><div class="model-stage"></div>
      <label class="turn-control">Turn <input type="range" min="-48" max="48" value="0" step="1" aria-label="Rotate the cigar in 3D"></label></div>
    <div class="photo-tools"><div class="photo-switch" role="group" aria-label="Inspect the cigar">
      <button type="button" data-photo="profile" aria-pressed="true">Full cigar</button><button type="button" data-photo="model" aria-pressed="false" hidden>Turn in 3D</button><button type="button" data-photo="band" aria-pressed="false">Band detail</button>
    </div></div></div>`;
}

const tabs = [
  ["notes", "Tasting notes"],
  ["story", "Full review"],
  ["specs", "Specifications"]
];

export function renderTasting(c, day, profileURL, bandURL, mask) {
  const paragraphs = c.note
    .flatMap((p) => p.split(/\n\s*\n/))
    .map((p) => p.trim())
    .filter(Boolean);
  const { excerpt, notes } = tastingNotes(c, paragraphs);
  const price = c.price == null ? null : (c.cur || "$") + Number(c.price).toFixed(2);
  const rankLabel = c.rank === 1 ? "2025 Cigar of the Year" : "No. " + c.rank + " of 2025";
  return `<article class="review" style="--review-tone:${esc(c.tint || "#77512d")}66">
    <div class="review-top"><div class="review-copy">
      <h2 id="panelTitle">${esc(c.name)}</h2><p class="review-rank">${rankLabel}</p>
      <div class="rating-summary">
        <div class="rating-dial" role="img" aria-label="Score ${c.score}" style="--score-arc:${Number(c.score) * 2.7}deg">
          <span class="dial-scale" aria-hidden="true"></span><span class="score" aria-hidden="true">${c.score}</span></div>
        <dl class="rating-facts"><div><dt>Origin</dt><dd>${esc(c.country)}</dd></div>
        ${c.strength ? `<div><dt>Strength</dt><dd>${esc(c.strength)}</dd></div>` : ""}</dl>
      </div></div>${photos(c, profileURL, bandURL, mask)}</div>
    <div class="reader"><div class="reader-inner"><div class="reader-tabs" role="tablist" aria-label="Explore the tasting">
      ${tabs.map(([id, label], i) => `<button type="button" id="tab-${id}" role="tab" aria-controls="part-${id}" aria-selected="${!i}" tabindex="${i ? -1 : 0}">${label}</button>`).join("")}
    </div>
    <section class="reading-panel notes-panel" role="tabpanel" id="part-notes" aria-labelledby="tab-notes" tabindex="0">
      ${
        notes.length
          ? `<div class="flavor-choices"><p id="flavorPrompt">Choose a flavor to explore.</p>
        <div class="flavor-list" role="group" aria-labelledby="flavorPrompt">${notes.map((n, i) => `<button type="button" data-flavor="${i}" aria-pressed="${!i}">${esc(n.flavor)}</button>`).join("")}</div></div>`
          : ""
      }
      <div class="notes-source"><div aria-live="polite" aria-atomic="true">
        ${notes.length ? notes.map((n, i) => `<blockquote class="taste-quote" data-quote="${i}" data-paragraph="${n.index}" data-start="${n.start}" data-length="${n.length}" ${i ? "hidden" : ""}>“${quoteWithMark(n)}”</blockquote>`).join("") : `<blockquote class="taste-quote">“${esc(excerpt)}”</blockquote>`}
      </div>${notes.length ? '<button type="button" class="source-link glass-action" data-read-source>Read in the full review <span class="cta-icon" aria-hidden="true"><i class="ui-arrow"></i></span></button>' : ""}</div>
    </section>
    <section class="reading-panel story-panel" role="tabpanel" id="part-story" aria-labelledby="tab-story" tabindex="0" hidden>
      <div class="story-text">${paragraphs.map((p, i) => `<p data-passage="${i}" tabindex="-1">${esc(p)}</p>`).join("")}</div>
    </section>
    <section class="reading-panel specs-panel" role="tabpanel" id="part-specs" aria-labelledby="tab-specs" tabindex="0" hidden>
      ${specGroup("The blend", [
        ["Wrapper", c.wrapper],
        ["Binder", c.binder],
        ["Filler", c.filler]
      ])}
      ${specGroup("Size &amp; origin", [
        ["Length", c.len ? c.len + " inches" : null],
        ["Ring gauge", c.ring],
        ["Strength", c.strength],
        ["Country", c.country],
        ["Made by", c.maker],
        ["Price in 2025", price]
      ])}
    </section>
    <div class="reader-footer"><a href="#room/${day.id}/${c.rank}">View this cabinet <span class="ui-arrow" aria-hidden="true">↗</span></a>
      ${c.video ? `<a href="https://www.cigaraficionado.com/video/${encodeURIComponent(c.video)}" target="_blank" rel="noopener">Watch the film <span class="ui-arrow" aria-hidden="true">↗</span></a>` : ""}</div></div></div></article>`;
}

export function enableTasting(review) {
  const list = review.querySelector('[role="tablist"]');
  const rail = selectionLens(list, '[aria-selected="true"]');
  const controls = [...list.querySelectorAll('[role="tab"]')];
  function selectTab(control) {
    for (const tab of controls) {
      const selected = tab === control;
      tab.setAttribute("aria-selected", String(selected));
      tab.tabIndex = selected ? 0 : -1;
      review.querySelector("#" + tab.getAttribute("aria-controls")).hidden = !selected;
    }
    rail.align();
  }
  list.addEventListener("keydown", (event) => {
    const pos = controls.indexOf(event.target);
    const i = {
      ArrowRight: (pos + 1) % controls.length,
      ArrowLeft: (pos + controls.length - 1) % controls.length,
      Home: 0,
      End: controls.length - 1
    }[event.key];
    if (pos < 0 || i === undefined || event.altKey || event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    selectTab(controls[i]);
    controls[i].focus({ preventScroll: true });
  });
  review.addEventListener("click", (event) => {
    const button = event.target.closest("button");
    if (!button) return;
    if (controls.includes(button)) return selectTab(button);
    if (button.hasAttribute("data-flavor")) {
      review
        .querySelectorAll("[data-flavor]")
        .forEach((b) => b.setAttribute("aria-pressed", String(b === button)));
      review.querySelectorAll("[data-quote]").forEach((q) => {
        q.hidden = q.dataset.quote !== button.dataset.flavor;
      });
    }
    if (button.hasAttribute("data-read-source")) {
      const quote = review.querySelector("[data-quote]:not([hidden])");
      const para = review.querySelector('[data-passage="' + quote.dataset.paragraph + '"]');
      const previous = review.querySelector(".story-text mark");
      if (previous) previous.replaceWith(previous.textContent);
      const text = para.textContent;
      const start = Number(quote.dataset.start),
        end = start + Number(quote.dataset.length);
      const mark = document.createElement("mark");
      mark.textContent = text.slice(start, end);
      para.replaceChildren(text.slice(0, start), mark, text.slice(end));
      selectTab(controls[1]);
      para.focus({ preventScroll: true });
      mark.scrollIntoView({ block: "center", behavior: "instant" });
    }
  });
  return rail.dispose;
}
