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
export const dayOf = (rank) => days.findIndex((day) => day.ranks.includes(rank));
export const pad = (value) => String(value).padStart(2, "0");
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
export function released(index, preview) {
  if (live) return days[index].ranks.some((rank) => records.has(rank));
  return preview === null || index <= preview;
}
export function completed(preview) {
  return live ? records.size === 25 : preview === null || preview === days.length - 1;
}

export function readPreview() {
  if (live) return days.reduce((latest, day, index) => day.ranks.some((rank) => records.has(rank)) ? index : latest, -1);
  const value = new URL(location.href).searchParams.get("day");
  if (value === "before") return -1;
  const index = days.findIndex((day) => day.id === value);
  return index < 0 ? null : index;
}
