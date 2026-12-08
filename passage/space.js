// The two interior plates share an optical center. Distances are in meters.
// The measured screen coordinates place the featured cigar on the front table.
export const aspectOfPlate = 1942 / 809;
const frameHeight = 1.16;
const frameWidth = aspectOfPlate * frameHeight;
const near = 0.22;
const far = 20;

export const tabletop = { u: 0.467, v: 0.806, width: 0.062, angle: (-9 * Math.PI) / 180 };

function softEdge(low, high, value) {
  const amount = Math.min(1, Math.max(0, (value - low) / (high - low)));
  return amount * amount * (3 - 2 * amount);
}

function furniture(u, v, x, y, rx, ry) {
  const radius = Math.hypot((u - x) / rx, (v - y) / ry);
  return 1 - softEdge(0.79, 1.12, radius);
}

const furnitureDepths = [
  [0.055, 0.78, 0.15, 0.22, 2.65],
  [0.31, 0.643, 0.114, 0.095, 4.05],
  [0.619, 0.588, 0.073, 0.108, 5.05],
  [0.79, 0.627, 0.092, 0.13, 4.65],
  [0.404, 0.841, 0.162, 0.111, 2.33]
];

export function distanceAt(u, v, wall = false) {
  if (wall) return 3.65 + 1.65 * (1 - u) + 0.22 * Math.cos(u * Math.PI);
  const timber = 6.9 + Math.sin(u * Math.PI * 1.4) * 1.2;
  let z = Math.min(timber, v > 0.54 ? 1.05 / (v - 0.54) : timber);
  for (const [x, y, rx, ry, depth] of furnitureDepths) {
    const cover = furniture(u, v, x, y, rx, ry);
    z += (Math.min(z, depth) - z) * cover;
  }
  return z;
}

export function worldPoint(u, v, depth) {
  return [(u - 0.5) * frameWidth * depth, (0.5 - v) * frameHeight * depth, depth];
}

// Off-axis perspective keeps the cabinet wall navigable even on a narrow
// screen. The lateral camera movement produces depth-dependent parallax.
export function cameraPose(width, height, turn, tilt, zoom, dolly) {
  const aspect = width / height;
  const viewX = Math.min(1, aspect / aspectOfPlate);
  const viewY = Math.min(1, aspectOfPlate / aspect);
  const centerU = 0.5 + 0.48 * (1 - viewX * zoom) * turn;
  const centerV = 0.5 + 0.28 * (1 - viewY * zoom) * tilt;
  const yaw = turn * 0.105;
  const cos = Math.cos(yaw),
    sin = Math.sin(yaw);
  const centerX = (centerU - 0.5) * frameWidth,
    centerY = (0.5 - centerV) * frameHeight;
  const centerZ = sin * centerX + cos;
  return {
    eye: [turn * 0.14, tilt * 0.046, dolly],
    rotation: [cos, sin],
    center: [(cos * centerX - sin) / centerZ, centerY / centerZ],
    half: [frameWidth * viewX * zoom * 0.5, frameHeight * viewY * zoom * 0.5],
    clip: [(far + near) / (far - near), (-2 * near * far) / (far - near)],
    viewX,
    viewY,
    turn,
    tilt,
    zoom
  };
}

export function screenPoint(u, v, depth, pose, useMesh) {
  if (!useMesh) {
    const { viewX, viewY, turn, tilt, zoom } = pose;
    const x = (u - (1 - viewX) * (0.5 + turn * 0.48)) / viewX;
    const y = (v - (1 - viewY) * (0.5 + tilt * 0.2)) / viewY;
    return [0.5 + (x - 0.5 - turn * 0.02) / zoom, 0.5 + (y - 0.5 - tilt * 0.0075) / zoom];
  }
  const [wx, wy, wz] = worldPoint(u, v, depth);
  const [cx, cy, cz] = pose.eye,
    [cos, sin] = pose.rotation;
  const x = wx - cx,
    y = wy - cy,
    z = wz - cz;
  const cameraZ = sin * x + cos * z;
  const nx = ((cos * x - sin * z) / cameraZ - pose.center[0]) / pose.half[0];
  const ny = (y / cameraZ - pose.center[1]) / pose.half[1];
  return [0.5 + nx * 0.5, 0.5 - ny * 0.5];
}
