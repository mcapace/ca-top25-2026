import { mediaURL } from "./media.js";

export const days = [
  {
    id: "mon",
    name: "Monday",
    date: 21,
    ranks: [10, 9, 8],
    range: "Nos. 10, 9 & 8",
    color: "#312b1c55"
  },
  {
    id: "tue",
    name: "Tuesday",
    date: 22,
    ranks: [7, 6, 5],
    range: "Nos. 7, 6 & 5",
    color: "#4b241d55"
  },
  {
    id: "wed",
    name: "Wednesday",
    date: 23,
    ranks: [4, 3, 2],
    range: "Nos. 4, 3 & 2",
    color: "#2b382855"
  },
  {
    id: "thu",
    name: "Thursday",
    date: 24,
    ranks: [1],
    range: "No. 1",
    description: "Select the Cigar of the Year to read the review.",
    color: "#41281228"
  },
  {
    id: "fri",
    name: "Friday",
    date: 25,
    ranks: Array.from({ length: 15 }, (_, i) => 11 + i),
    range: "Nos. 11–25",
    description: "Move through five trays, three cigars at a time.",
    color: "#34291c60"
  }
];
export const records = new Map(window.CA_TOP25.map((record) => [record.rank, record]));
export const dayOf = (rank) => days.findIndex((day) => day.ranks.includes(rank));
export const pad = (value) => String(value).padStart(2, "0");
export const profile = (rank) => mediaURL("assets/" + (rank <= 2 ? "hi/" : "") + "k" + rank + ".webp");
export const band = (rank) => mediaURL("assets/" + (rank <= 2 ? "hi/" : "") + "b" + rank + ".webp");
export const released = (day, preview) => preview === null || day <= preview;
export const completed = (preview) => preview === null || preview === days.length - 1;

export function readPreview() {
  const value = new URL(location.href).searchParams.get("day");
  if (value === "before") return -1;
  const index = days.findIndex((day) => day.id === value);
  return index < 0 ? null : index;
}
