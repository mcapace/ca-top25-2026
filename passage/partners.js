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

export function retailerLink(record) {
  const url = productUrl(record);
  if (!url) return "";
  return `<a class="retailer-link action glass-action" data-retailer="neptune" href="${esc(url)}"
    rel="sponsored noopener" target="_blank" aria-description="Opens in a new tab">
    <span class="cta-label">Buy now at Neptune Cigars</span>${arrow}</a>`;
}

export function shopLink() {
  if (![...records.values()].some(productUrl)) return "";
  return `<a class="shop-link action glass-action" href="#shop" aria-label="Buy now at Neptune Cigars, choose a cigar">
    <span class="cta-label">Buy now</span>${arrow}</a>`;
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
