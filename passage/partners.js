import { esc } from "./html.js";
import { mediaURL } from "./media.js";
import { year } from "./catalog.js";

export function sponsor(dark = true) {
  if (year !== 2026) return "";
  const logo = mediaURL("partners/neptune-logo" + (dark ? "-dark" : "") + ".png");
  return `<a class="sponsor-lockup" href="https://www.neptunecigar.com/" target="_blank" rel="sponsored noopener"><span>Presented by</span><img src="${logo}" width="388" height="201" alt="Neptune Cigars"></a>`;
}

export function retailerLink(record) {
  if (year !== 2026) return "";
  const address = Object.hasOwn(record, "neptuneUrl") ? record.neptuneUrl : window.CA_NEPTUNE?.[record.slug];
  if (!address) return "";
  try {
    const url = new URL(address);
    if (url.protocol !== "https:" || !["www.neptunecigar.com", "neptunecigar.com"].includes(url.host) ||
        url.username || url.password || !/^\/cigars\/[^/]+\/?$/.test(url.pathname)) return "";
    return `<a class="retailer-link" href="${esc(url.href)}" rel="sponsored noopener" target="_blank">Buy now at Neptune Cigars <span aria-hidden="true">↗</span></a>`;
  } catch {
    return "";
  }
}
