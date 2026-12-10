// Only the archive loads data.js. The public beta reads its own published manifest.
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
// The same-origin mirror follows main even when a bot commit skips a Vercel build.
const partners = window.CA_ASSETS ? Promise.resolve({}) :
  (hosted ? readJSON("/published/neptune.json").catch(() => readJSON("/partners/neptune.json")) :
    readJSON("/partners/neptune.json")).catch(() => ({}));
async function published() {
  if (hosted) {
    try {
      const edition = await readJSON("/published/2026/manifest.json");
      if (edition.year !== year || !Array.isArray(edition.cigars)) throw new Error("Edition mismatch");
      window.CA_USE_MIRROR = true;
      return edition;
    } catch { /* The deployed snapshot is available if the mirror is offline. */ }
  }
  return readJSON("/editions/2026/manifest.json");
}
if (year === 2026) {
  try {
    const [calendar, manifest] = await Promise.all([readJSON("/editions/2026/calendar.json"), published()]);
    if (manifest.year !== year || calendar.year !== year || !Array.isArray(manifest.cigars)) throw new Error("Edition mismatch");
    window.CA_CALENDAR = calendar.days;
    window.CA_TOP25 = manifest.cigars;
  } catch {
    window.CA_EDITION_UNAVAILABLE = true;
    window.CA_TOP25 = [];
  }
}
window.CA_NEPTUNE = (await partners)[year] || {};
await import("./lounge.js");
