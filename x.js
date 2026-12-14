// Escape from the X: 3 X marks (low / mid / high) per round; any body point inside one when time runs out = no point.
import { landmarker, camera, pts, hip, SKELETON as BONES } from './pose.js';
const PTS = [0, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28]; // nose, shoulders, elbows, wrists, hips, knees, ankles
const ROUNDS = 8;
const inside = (p, r) => p && p.x > r.x && p.x < r.x + r.w && p.y > r.y && p.y < r.y + r.h;
export const hits = (P, rects) => PTS.some((i) => rects.some((r) => inside(P[i], r)));

// 3 marks in different bands and columns: floor (forces a jump), middle, head height (forces a duck)
export function makeRects(rnd = Math.random) {
  const cols = [0, 1, 2].sort(() => rnd() - 0.5), w = 0.3;
  const bands = [{ y: 0.78, h: 0.22 }, { y: 0.4, h: 0.3 }, { y: 0, h: 0.3 }];
  return bands.map((b, i) => ({ x: Math.min(1 - w, cols[i] / 3 + rnd() * 0.04), y: b.y, w, h: b.h }));
}

// assign detections to tracks by nearest hip (greedy)
function track(tracks, people) {
  const free = people.map((P) => ({ P, c: hip(P) })).filter((d) => d.c);
  for (const t of tracks) {
    let best = -1, bd = 0.25;
    free.forEach((d, i) => { const dd = Math.hypot(d.c.x - t.c.x, d.c.y - t.c.y); if (dd < bd) { bd = dd; best = i; } });
    if (best >= 0) { const d = free.splice(best, 1)[0]; t.P = d.P; t.c = d.c; t.seen = performance.now(); }
    else if (performance.now() - t.seen > 400) t.P = null;
  }
}

export async function playX({ names, canvas, onStatus, onPoint }) {
  const ctx = canvas.getContext('2d');
  onStatus('Kamera açılıyor…');
  const cam = await camera(), video = cam.video;
  onStatus('Vücut takibi yükleniyor…');
  const L = await landmarker(6);
  if (cam.dead) throw new Error('iptal');
  let prev = performance.now(), people = [], last = -1, tracks = [], phase = 'line', rects = [], t0 = 0, round = 0, verdict = new Map(), running = true;
  const fit = () => { canvas.width = canvas.clientWidth * devicePixelRatio; canvas.height = canvas.clientHeight * devicePixelRatio; };
  fit(); addEventListener('resize', fit);
  const stop = () => { running = false; cam.stop(); removeEventListener('resize', fit); };

  return new Promise((resolve) => {
    const startRounds = () => {
      // lock names to people left→right
      const lined = people.map(pts).map((P) => ({ P, c: hip(P) })).filter((d) => d.c).sort((a, b) => a.c.x - b.c.x);
      tracks = lined.slice(0, names.length).map((d, i) => ({ name: names[i], P: d.P, c: d.c, seen: performance.now() }));
      nextRound();
    };
    const nextRound = () => { round++; if (round > ROUNDS) { stop(); resolve(); return; } rects = makeRects(); verdict.clear(); phase = 'count'; t0 = performance.now(); };
    canvas.onclick = () => { if (phase === 'line' && people.length) startRounds(); };

    const frame = (now) => {
      if (!running || cam.dead) return stop();
      // portrait: the hub shows a "rotate the phone" overlay; freeze the clock until landscape
      if (innerHeight > innerWidth) { t0 += now - prev; prev = now; requestAnimationFrame(frame); return; }
      prev = now;
      if (video.currentTime !== last) { last = video.currentTime; people = L.detectForVideo(video, now).landmarks || []; }
      const W = canvas.width, H = canvas.height, vw = video.videoWidth, vh = video.videoHeight;
      // cover-fit the mirrored video; landmarks map through the same transform
      const s = Math.max(W / vw, H / vh), dw = vw * s, dh = vh * s, ox = (W - dw) / 2, oy = (H - dh) / 2;
      const X = (x) => ox + x * dw, Y = (y) => oy + y * dh;
      ctx.save(); ctx.translate(W, 0); ctx.scale(-1, 1); ctx.drawImage(video, W - ox - dw, oy, dw, dh); ctx.restore();
      const mine = people.map(pts);
      if (phase !== 'line') track(tracks, mine);
      const secs = Math.max(2, 5 - Math.floor(round / 3)); // gets faster
      const left = secs - (now - t0) / 1000;

      if (phase === 'count' && left <= 0) {
        for (const t of tracks) { const ok = !!t.P && !hits(t.P, rects); verdict.set(t, ok); if (ok) onPoint(t.name, 1); }
        try { navigator.vibrate?.(200); } catch (e) {}
        phase = 'judge'; t0 = now;
      }
      if (phase === 'judge' && now - t0 > 2200) nextRound();

      if (phase !== 'line') for (const r of rects) {
        ctx.fillStyle = 'rgba(255,59,31,.28)'; ctx.fillRect(X(r.x), Y(r.y), r.w * dw, r.h * dh);
        ctx.strokeStyle = '#ff3b1f'; ctx.lineWidth = 10 * devicePixelRatio; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(X(r.x), Y(r.y)); ctx.lineTo(X(r.x + r.w), Y(r.y + r.h)); ctx.moveTo(X(r.x + r.w), Y(r.y)); ctx.lineTo(X(r.x), Y(r.y + r.h)); ctx.stroke();
      }
      const list = phase === 'line' ? mine.map((P, i) => ({ P, name: names[i] || '?' })).sort((a, b) => (hip(a.P)?.x ?? 0) - (hip(b.P)?.x ?? 0)).map((d, i) => ({ P: d.P, name: names[i] || '?' })) : tracks;
      for (const t of list) {
        if (!t.P) continue;
        const v = verdict.get(t), col = v === undefined ? '#ffe14a' : v ? '#12a150' : '#ff3b1f';
        ctx.strokeStyle = col; ctx.lineWidth = 6 * devicePixelRatio;
        for (const [a, b] of BONES) if (t.P[a] && t.P[b]) { ctx.beginPath(); ctx.moveTo(X(t.P[a].x), Y(t.P[a].y)); ctx.lineTo(X(t.P[b].x), Y(t.P[b].y)); ctx.stroke(); }
        const h = t.P[0] || hip(t.P);
        if (h) { ctx.fillStyle = col; ctx.font = `700 ${28 * devicePixelRatio}px -apple-system,system-ui,sans-serif`; ctx.textAlign = 'center'; ctx.fillText(t.name, X(h.x), Y(h.y) - 30 * devicePixelRatio); }
      }
      ctx.fillStyle = '#fff'; ctx.strokeStyle = '#121110'; ctx.lineWidth = 8 * devicePixelRatio; ctx.textAlign = 'center';
      ctx.font = `800 ${(phase === 'count' ? 120 : 40) * devicePixelRatio}px -apple-system,system-ui,sans-serif`;
      const msg = phase === 'line' ? (people.length ? `${people.length} kişi · başlamak için dokun` : 'Herkes kadraja girsin')
        : phase === 'count' ? String(Math.ceil(left)) : `Tur ${round}/${ROUNDS}`;
      ctx.strokeText(msg, W / 2, phase === 'count' ? H / 2 : 70 * devicePixelRatio); ctx.fillText(msg, W / 2, phase === 'count' ? H / 2 : 70 * devicePixelRatio);
      onStatus('');
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  });
}
