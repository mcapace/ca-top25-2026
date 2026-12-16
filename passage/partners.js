import { esc } from "./html.js";
import { mediaURL } from "./media.js";
import { byRank, days, profile, records, year } from "./catalog.js";

export function sponsor(dark = true) {
  if (year !== 2026) return "";
  const logo = mediaURL("partners/neptune-logo" + (dark ? "-dark" : "") + ".png");
  return `<a class="sponsor-lockup" href="https://www.neptunecigar.com/" target="_blank" rel="sponsored noopener"><span>Presented by</span><img src="${logo}" width="388" height="201" alt="Neptune Cigars"></a>`;
}

function productUrl(record) {
  if (year !== 2026) return "";
  const address = Object.hasOwn(record, "neptuneUrl") ? record.neptuneUrl : window.CA_NEPTUNE?.[record.slug];
  if (!address) return "";
  try {
    const url = new URL(address);
    if (url.protocol !== "https:" || !["www.neptunecigar.com", "neptunecigar.com"].includes(url.host) ||
        url.username || url.password || !/^\/cigars\/[^/]+\/?$/.test(url.pathname)) return "";
    return url.href;
  } catch {
    return "";
  }
}

const arrow = '<span class="cta-icon" aria-hidden="true"><i class="ui-arrow"></i></span>';

export function retailerLink(record, compact = false) {
  const url = productUrl(record);
  if (!url) return "";
  if (compact) {
    return `<a class="quick-buy" data-retailer="neptune" href="${esc(url)}" rel="sponsored noopener" target="_blank"
      aria-label="Buy ${esc(record.name)} at Neptune Cigars" aria-description="Opens in a new tab">
      <span>Buy now<span class="retailer-name"> at Neptune</span> <i class="ui-arrow" aria-hidden="true"></i></span></a>`;
  }
  return `<a class="retailer-link action glass-action" data-retailer="neptune" href="${esc(url)}"
    rel="sponsored noopener" target="_blank" aria-description="Opens in a new tab">
    <span class="cta-label">Buy now at Neptune Cigars</span>${arrow}</a>`;
}

export function reviewPartner(c) {
  if (year !== 2026) return "";
  const buy = retailerLink(c);
  const offer = buy ? `<div class="retailer-product">
    <img src="${profile(c.rank)}" alt="" width="800" height="200" loading="lazy">
    <div><strong>${esc(c.name)}</strong>${c.dimensions ? `<span>${esc(c.dimensions)}</span>` : ""}</div>
  </div>` : "";
  return `<aside class="review-partner" aria-label="2026 presenting sponsor">${sponsor(Boolean(buy))}${offer}${buy}</aside>`;
}

export function shopLink() {
  if (![...records.values()].some(productUrl)) return "";
  return `<a class="shop-link action glass-action" href="#shop" aria-label="Buy now at Neptune Cigars, choose a cigar">
    <span class="cta-label">Buy now</span>${arrow}</a>`;
}

// Refresh only purchase controls. Keep the open article, player and ad slots intact.
export function updateOffers(cigars, fallback) {
  const before = new Map([...records].map(([rank, c]) => [rank, productUrl(c)]));
  if (fallback) window.CA_NEPTUNE = fallback;
  for (const incoming of cigars) {
    const c = records.get(incoming.rank);
    if (c && c.slug === incoming.slug && Object.hasOwn(incoming, "neptuneUrl")) {
      c.neptuneUrl = incoming.neptuneUrl;
    }
  }
  const changed = [...records.values()].filter(c => before.get(c.rank) !== productUrl(c));
  if (!changed.length) return;
  const intro = document.getElementById("introPartner");
  if (Boolean(intro.querySelector(".shop-link")) !== Boolean(shopLink())) intro.innerHTML = sponsor() + shopLink();
  const panel = document.querySelector("#panel[open]");
  const list = panel?.querySelector(".shop");
  if (list) list.outerHTML = shop();
  const review = panel?.querySelector(".review");
  const current = Number(review?.querySelector(".review-photo")?.dataset.rank);
  for (const c of changed) {
    for (const card of document.querySelectorAll(`[data-offer-rank="${c.rank}"]`)) {
      card.querySelector(".quick-buy")?.remove();
      card.insertAdjacentHTML("beforeend", retailerLink(c, true));
    }
    if (current !== c.rank) continue;
    const hero = review.querySelector(".review-top") || review.querySelector(".story-chapters");
    hero.querySelector(".retailer-link")?.remove();
    hero.insertAdjacentHTML("beforeend", retailerLink(c));
    review.querySelector(".review-partner").outerHTML = reviewPartner(c);
  }
}

export function shop() {
  const ranks = days.flatMap(day => day.ranks);
  if (byRank) ranks.sort((a, b) => a - b);
  const available = ranks.map(rank => records.get(rank)).filter(c => c && productUrl(c));
  const rows = available.map(c => `<li>
    <a class="shop-cigar" href="#review/${c.rank}">
      <img src="${profile(c.rank)}" alt="" width="800" height="200">
      <div><h3>${esc(c.name)}</h3>
        <span>No. ${c.rank} · Score ${c.score}${c.dimensions ? " · " + esc(c.dimensions) : ""}</span>
        <span class="shop-read">Read review <i class="ui-arrow" aria-hidden="true"></i></span>
      </div>
    </a>
    ${retailerLink(c)}
  </li>`).join("");
  return `<section class="shop panel-wrap">
    <header><h2 class="panel-title" id="panelTitle">Shop the Top 25</h2>${sponsor()}</header>
    ${rows ? `<ol>${rows}</ol>` : '<p class="panel-text">Product links will appear here as Neptune confirms availability.</p>'}
    <a class="text-link" href="#gallery">Explore the rankings <i class="ui-arrow" aria-hidden="true"></i></a>
  </section>`;
}
