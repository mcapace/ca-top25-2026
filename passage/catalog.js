import { mediaURL } from "./media.js";

export const year = Number(document.documentElement.dataset.edition) || 2025;
export const live = year === 2026;
export const days = [
  {
    id: "mon",
    name: "Monday",
    date: 14,
    ranks: [10, 9, 8],
    range: "Nos. 10, 9 & 8",
    color: "#312b1c55"
  },
  {
    id: "tue",
    name: "Tuesday",
    date: 15,
    ranks: [7, 6, 5],
    range: "Nos. 7, 6 & 5",
    color: "#4b241d55"
  },
  {
    id: "wed",
    name: "Wednesday",
    date: 16,
    ranks: [4, 3, 2],
    range: "Nos. 4, 3 & 2",
    color: "#2b382855"
  },
  {
    id: "thu",
    name: "Thursday",
    date: 17,
    ranks: [1],
    range: "No. 1",
    description: "Select the Cigar of the Year to read the review.",
    color: "#41281228"
  },
  {
    id: "fri",
    name: "Friday",
    date: 18,
    ranks: Array.from({ length: 15 }, (_, i) => 11 + i),
    range: "Nos. 11–25",
    description: "Move through five trays, three cigars at a time.",
    color: "#34291c60"
  }
];
if (window.CA_CALENDAR) {
  for (const day of days) {
    const release = window.CA_CALENDAR.find((entry) => entry.id === day.id);
    day.date = Number(release.date.slice(-2));
    day.ranks = release.ranks;
  }
}
export const records = new Map(window.CA_TOP25.map((record) => [record.rank, record]));
export const byRank = !live || records.size === 25;
export const dayOf = (rank) => days.findIndex((day) => day.ranks.includes(rank));
export const pad = (value) => String(value).padStart(2, "0");

// Save the landing page before opening a tasting changes the navigation link.
const classicIndex = document.getElementById("classicNav")?.href || "https://www.cigaraficionado.com/top25/" + year;
export function classicUrl(cigar) {
  return cigar?.slug ? new URL("/top25cigar/" + cigar.slug, classicIndex).href : classicIndex;
}

export function rankRange(cabinet, separator = "–") {
  const first = Math.min(...cabinet.ranks);
  const last = Math.max(...cabinet.ranks);
  return first === last ? String(first) : first + separator + last;
}

export function cabinetHash(cabinet) {
  return "#room/" + (live ? cabinet.id : rankRange(cabinet, "-"));
}

export function cabinetLabel(cabinet) {
  if (!byRank) return cabinet.name + "’s cabinet, " + cabinet.range;
  return cabinet.ranks.length === 1 ? "No. 1, Cigar of the Year" : "Cabinet for Nos. " + rankRange(cabinet);
}

// Keep shared rehearsal links working in the finished archive, including their tray and review.
export function normalizeArchiveLink(weekTarget) {
  if (live) return;
  const url = new URL(location.href);
  if (url.searchParams.has("day")) {
    const cabinet = days.find((entry) => entry.id === url.searchParams.get("day"));
    url.searchParams.delete("day");
    if (!url.hash && cabinet) url.hash = weekTarget === "#humidor" ? cabinetHash(cabinet) : weekTarget;
  }
  if (url.hash === "#week") url.hash = weekTarget;
  const [view, key, ...rest] = url.hash.slice(1).split("/");
  if (view === "room") {
    const cabinet = days.find((entry) => entry.id === key);
    if (cabinet) url.hash = [cabinetHash(cabinet), ...rest].join("/");
  }
  if (url.href !== location.href) {
    try {
      history.replaceState(history.state, "", url);
    } catch {
      location.replace(url.href);
    }
  }
}
export function profile(rank) {
  if (live) {
    const path = records.get(rank).profile;
    return mediaURL(window.CA_USE_MIRROR ? path.replace(/^editions\//, "published/") : path);
  }
  return archivePhoto(rank, "k");
}
function archivePhoto(rank, kind) {
  return mediaURL("assets/" + (rank <= 2 ? "hi/" : "") + kind + rank + ".webp");
}
export const band = (rank) => live ? null : archivePhoto(rank, "b");
export function released(index) {
  return days[index].ranks.some((rank) => records.has(rank));
}
