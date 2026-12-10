import { esc } from "./html.js";
import { mediaURL } from "./media.js";
import { live } from "./catalog.js";

export function sponsor(dark = true) {
  const logo = mediaURL("partners/neptune-logo" + (dark ? "-dark" : "") + ".png");
  return `<a class="sponsor-lockup" href="https://www.neptunecigar.com/" target="_blank" rel="sponsored noopener"><span>${live ? "Presented by" : "Beta sponsor preview"}</span><img src="${logo}" width="388" height="201" alt="Neptune Cigars"></a>`;
}

export function retailerLink(record) {
  const address = window.CA_NEPTUNE?.[record.slug];
  if (!address) return "";
  try {
    const url = new URL(address);
    if (url.protocol !== "https:" || !["www.neptunecigar.com", "neptunecigar.com"].includes(url.host) ||
        url.username || url.password || !/^\/cigars\/[^/]+\/?$/.test(url.pathname)) return "";
    return `<a class="retailer-link" href="${esc(url.href)}" rel="sponsored noopener" target="_blank">Check availability at Neptune Cigars <span aria-hidden="true">↗</span></a>`;
  } catch {
    return "";
  }
}
