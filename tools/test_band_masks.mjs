import assert from "node:assert/strict";
import test from "node:test";
import { bandMask } from "../edition/band-mask.js";

const size = 520;

function edgesAt(rank, y) {
  const points = [...bandMask(rank).matchAll(/([\d.]+)% ([\d.]+)%/g)].map(
    ([, x, y]) => [Number(x) * size / 100, Number(y) * size / 100]
  );
  const intersections = [];
  for (const [i, [x1, y1]] of points.entries()) {
    const [x2, y2] = points[(i + 1) % points.length];
    if (y1 === y2 || y < Math.min(y1, y2) || y > Math.max(y1, y2)) continue;
    intersections.push(x1 + (x2 - x1) * (y - y1) / (y2 - y1));
  }
  assert.ok(intersections.length >= 2, `No. ${rank} has no outline at row ${y}`);
  return [Math.min(...intersections), Math.max(...intersections)];
}

test("all 25 archive band masks enclose the photographed cigar from top to bottom", () => {
  for (let rank = 1; rank <= 25; rank++) {
    for (let y = 0; y <= size; y += 10) {
      const [left, right] = edgesAt(rank, y);
      assert.ok(left > 0 && left < size / 2 && right > size / 2 && right < size,
        `No. ${rank} at row ${y}`);
    }
  }
});

test("the crop follows the paper, foil and wrapper at their outer edges", () => {
  // [rank, row, left edge, right edge] read from the original 520px studio plates.
  // A few pixels of tolerance allow for the paper's soft photographed edge.
  const landmarks = [
    [2, 155, 139, 373], [4, 155, 139, 370], [5, 65, 134, 375],
    [6, 101, 129, 379], [6, 248, 130, 378], [6, 309, 134, 374], [6, 362, 131, 376],
    [8, 310, 137, 377], [9, 206, 155, 352], [10, 399, 136, 372],
    [11, 155, 126, 381], [11, 362, 131, 383], [12, 70, 136, 375],
    [15, 0, 155, 337], [15, 140, 151, 354], [15, 415, 150, 356],
    [17, 260, 132, 380], [17, 310, 131, 379], [21, 312, 120, 399],
    [22, 362, 136, 378], [23, 104, 135, 376]
  ];
  for (const [rank, y, expectedLeft, expectedRight] of landmarks) {
    const [left, right] = edgesAt(rank, y);
    assert.ok(Math.abs(left - expectedLeft) <= 3 && Math.abs(right - expectedRight) <= 3,
      `No. ${rank} at row ${y} measured ${left.toFixed(1)} to ${right.toFixed(1)}`);
  }
});
