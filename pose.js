// Shared camera + MediaPipe pose helpers for the camera games (X, YouTube dance).
const LIB = new URL('./dans/vendor/mediapipe/vision_bundle.mjs', import.meta.url).href;
const WASM = new URL('./dans/vendor/mediapipe/wasm', import.meta.url).href;
const MODEL = new URL('./dans/models/pose_landmarker_lite.task', import.meta.url).href;

const cache = new Map();
export async function landmarker(numPoses) {
  if (cache.has(numPoses)) return cache.get(numPoses);
  const vision = await import(LIB);
  const files = await vision.FilesetResolver.forVisionTasks(WASM);
  const opt = (delegate) => ({ baseOptions: { modelAssetPath: MODEL, delegate }, runningMode: 'VIDEO', numPoses, minPoseDetectionConfidence: 0.5, minPosePresenceConfidence: 0.5, minTrackingConfidence: 0.5 });
  let lm;
  try { lm = await vision.PoseLandmarker.createFromOptions(files, opt('GPU')); } catch (e) { lm = await vision.PoseLandmarker.createFromOptions(files, opt('CPU')); }
  cache.set(numPoses, lm);
  return lm;
}

// quit(): the hub's × button. Stops every open camera; loops see cam.dead and end, a camera still opening is closed.
let gen = 0;
const open = new Set();
export function quit() { gen++; for (const c of open) c.stop(); }
export async function camera() {
  const g = gen;
  const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
  const video = Object.assign(document.createElement('video'), { srcObject: stream, playsInline: true, muted: true });
  const cam = { video, dead: false, stop: () => { cam.dead = true; open.delete(cam); stream.getTracks().forEach((t) => t.stop()); } };
  open.add(cam);
  if (g !== gen) cam.stop();
  else await video.play();
  return cam;
}

// mirrored, normalised points; null when not visible
export const pts = (pose) => pose.map((p) => (p.visibility ?? 1) > 0.5 ? { x: 1 - p.x, y: p.y } : null);
export const hip = (P) => { const a = P[23], b = P[24]; return a && b ? { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } : (a || b || P[0]); };
export const SKELETON = [[11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24], [23, 25], [25, 27], [24, 26], [26, 28]];

// Dance matching: unit directions of 10 bones, so body size and position do not matter.
export const BONES = [[11, 13], [13, 15], [12, 14], [14, 16], [23, 25], [25, 27], [24, 26], [26, 28], [11, 23], [12, 24]];
export function dirs(P, aspect = 16 / 9) {
  return BONES.map(([a, b]) => {
    if (!P[a] || !P[b]) return null;
    const dx = (P[b].x - P[a].x) * aspect, dy = P[b].y - P[a].y, l = Math.hypot(dx, dy) || 1;
    return [+(dx / l).toFixed(3), +(dy / l).toFixed(3)];
  });
}
// 1 when every bone points the same way (under 20°), 0 beyond 70°; bones missing on either side are ignored
export function similarity(a, b) {
  let s = 0, n = 0;
  for (let i = 0; i < BONES.length; i++) {
    if (!a[i] || !b[i]) continue;
    const ang = Math.acos(Math.max(-1, Math.min(1, a[i][0] * b[i][0] + a[i][1] * b[i][1]))) * 180 / Math.PI;
    s += Math.max(0, Math.min(1, (70 - ang) / 50)); n++;
  }
  return n >= 4 ? s / n : 0;
}
export function nearest(frames, t, tol = 0.3) {
  let lo = 0, hi = frames.length - 1;
  while (lo < hi) { const m = (lo + hi) >> 1; if (frames[m].t < t) lo = m + 1; else hi = m; }
  const c = [frames[lo], frames[lo - 1]].filter(Boolean).sort((p, q) => Math.abs(p.t - t) - Math.abs(q.t - t))[0];
  return c && Math.abs(c.t - t) <= tol ? c : null;
}
