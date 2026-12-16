// Only the archive loads data.js. The public beta reads its own published manifest.
import "./privacy.js";

const year = Number(document.documentElement.dataset.edition);
const hosted = location.protocol === "https:";
async function readJSON(path) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    const response = await fetch(path, { cache: "no-cache", signal: controller.signal });
    if (!response.ok) throw new Error("Could not load " + path);
    return await response.json();
  } finally {
    clearTimeout(timeout);
  }
}
async function readEdition(path) {
  const edition = await readJSON(path);
  if (edition.year !== year || !Array.isArray(edition.cigars)) throw new Error("Edition mismatch");
  return edition;
}

async function published(initial = false) {
  const snapshot = readEdition("/editions/2026/manifest.json");
  if (!hosted) return snapshot;
  // The mirror can lag a deployment or lead it when a bot commit skips a build.
  // Imports retain published ranks. Prefer the mirror for same-size corrections.
  const [deployed, mirror] = await Promise.allSettled([snapshot, readEdition("/published/2026/manifest.json")]);
  if (mirror.status === "fulfilled" &&
      (deployed.status === "rejected" || mirror.value.cigars.length >= deployed.value.cigars.length)) {
    if (initial) window.CA_USE_MIRROR = true;
    return mirror.value;
  }
  return snapshot;
}
async function retailerLinks() {
  // A newer list can have fewer links when a product is withdrawn.
  const [deployed, mirror] = await Promise.all([
    readJSON("/partners/neptune.json").catch(() => null),
    hosted ? readJSON("/published/neptune.json").catch(() => null) : null
  ]);
  return mirror && (mirror.revision ?? 0) >= (deployed?.revision ?? 0) ? mirror : deployed;
}

let revision = -1;
if (year === 2026) {
  if (new URLSearchParams(location.search).get("adcheck") === "1") import("./banner-check.js");
  const partners = retailerLinks();
  try {
    const [calendar, manifest] = await Promise.all([readJSON("/editions/2026/calendar.json"), published(true)]);
    if (calendar.year !== year) throw new Error("Edition mismatch");
    window.CA_CALENDAR = calendar.days;
    window.CA_TOP25 = manifest.cigars;
    // The published mirror can advance before the next HTML deployment.
    if (manifest.classicRelease) {
      const link = document.getElementById("classicNav");
      const address = new URL(link.href);
      address.searchParams.set("release", manifest.classicRelease);
      address.searchParams.set("published", manifest.cigars.length);
      link.href = address.href;
    }
  } catch {
    window.CA_EDITION_UNAVAILABLE = true;
    window.CA_TOP25 = [];
  }
  const links = await partners;
  revision = links?.revision ?? 0;
  window.CA_NEPTUNE = links?.[year] || {};
}
await import("./lounge.js");

// A shop link can arrive after the morning release, while a reader still has the tab open.
if (year === 2026 && hosted && !window.CA_EDITION_UNAVAILABLE) {
  const { updateOffers } = await import("./partners.js");
  let checked = Date.now();
  async function refresh() {
    if (document.hidden || Date.now() - checked < 60000) return;
    checked = Date.now();
    const [manifest, links] = await Promise.all([published().catch(() => null), retailerLinks()]);
    const newer = links?.[year] && links.revision > revision;
    if (newer) revision = links.revision;
    updateOffers(manifest?.cigars || [], newer ? links[year] : null);
  }
  window.addEventListener("pageshow", refresh);
  document.addEventListener("visibilitychange", refresh);
  window.setInterval(refresh, 120000);
}
