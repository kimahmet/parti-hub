// YouTube dance: the embedded video is the coach and the music.
// record(): one person dances along; their bone directions are stored against video time.
// play(): two players are scored against that recording, frame by frame.
import { landmarker, camera, pts, hip, dirs, similarity, nearest, SKELETON } from './pose.js';

export function videoId(url) {
  const m = String(url).match(/(?:youtu\.be\/|v=|shorts\/|embed\/)([\w-]{11})/) || String(url).match(/^([\w-]{11})$/);
  return m ? m[1] : null;
}

let apiP = null;
const api = () => apiP ||= new Promise((res, rej) => {
  if (window.YT?.Player) return res(window.YT);
  window.onYouTubeIframeAPIReady = () => res(window.YT);
  const s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api'; s.onerror = () => rej(new Error('YouTube yüklenemedi')); document.head.append(s);
});

// layer: { box (video host), canvas (camera corner), go (start button), status (text el) }
async function setup(layer, id, numPoses) {
  layer.status.textContent = 'Kamera ve video hazırlanıyor…';
  const [YT, cam, L] = await Promise.all([api(), camera(), landmarker(numPoses)]);
  const player = await new Promise((res) => {
    const p = new YT.Player(layer.box, { videoId: id, playerVars: { playsinline: 1, controls: 0, rel: 0, modestbranding: 1, disablekb: 1 }, events: { onReady: () => res(p) } });
  });
  layer.status.textContent = '';
  // one tap starts the video (browsers need a tap for sound)
  await new Promise((res) => { layer.go.hidden = false; layer.go.onclick = () => { layer.go.hidden = true; player.playVideo(); res(); }; });
  return { YT, cam, L, player };
}

function drawCam(ctx, video, people, colors) {
  const W = ctx.canvas.width = ctx.canvas.clientWidth * devicePixelRatio, H = ctx.canvas.height = ctx.canvas.clientHeight * devicePixelRatio;
  ctx.save(); ctx.translate(W, 0); ctx.scale(-1, 1); ctx.drawImage(video, 0, 0, W, H); ctx.restore();
  people.forEach((P, i) => {
    ctx.strokeStyle = colors[i] || '#fff'; ctx.lineWidth = 4 * devicePixelRatio; ctx.lineCap = 'round';
    for (const [a, b] of SKELETON) if (P[a] && P[b]) { ctx.beginPath(); ctx.moveTo(P[a].x * W, P[a].y * H); ctx.lineTo(P[b].x * W, P[b].y * H); ctx.stroke(); }
  });
}

export async function record(layer, id) {
  const { YT, cam, L, player } = await setup(layer, id, 1);
  const ctx = layer.canvas.getContext('2d'), frames = [];
  let last = -1, lastT = -1;
  return new Promise((resolve) => {
    const tick = (now) => {
      if (cam.dead) { player.destroy(); return; } // quit
      const st = player.getPlayerState();
      if (st === YT.PlayerState.ENDED) { cam.stop(); const title = player.getVideoData()?.title || id; player.destroy(); return resolve({ id, title, frames }); }
      let people = [];
      if (cam.video.currentTime !== last) { last = cam.video.currentTime; people = (L.detectForVideo(cam.video, now).landmarks || []).map(pts); }
      const t = player.getCurrentTime();
      if (st === YT.PlayerState.PLAYING && people[0] && t - lastT >= 0.1) { frames.push({ t: +t.toFixed(2), d: dirs(people[0], cam.video.videoWidth / cam.video.videoHeight) }); lastT = t; }
      drawCam(ctx, cam.video, people, ['#ffcc00']);
      layer.status.textContent = st === YT.PlayerState.PLAYING ? `Kayıt: ${frames.length} poz` : '';
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}

// returns [scoreLeft, scoreRight] in 0..100
export async function play(layer, routine, onLive) {
  const { YT, cam, L, player } = await setup(layer, routine.id, 2);
  const ctx = layer.canvas.getContext('2d'), sum = [0, 0];
  let lv = [0, 0], n = 0, last = -1, people = [], lastT = -1;
  return new Promise((resolve) => {
    const tick = (now) => {
      if (cam.dead) { player.destroy(); return; } // quit
      const st = player.getPlayerState();
      if (st === YT.PlayerState.ENDED) { cam.stop(); player.destroy(); return resolve(sum.map((s) => Math.round(n ? s / n * 100 : 0))); }
      if (cam.video.currentTime !== last) {
        last = cam.video.currentTime;
        people = (L.detectForVideo(cam.video, now).landmarks || []).map(pts).filter((P) => hip(P)).sort((a, b) => hip(a).x - hip(b).x).slice(0, 2);
      }
      const t = player.getCurrentTime(), ref = st === YT.PlayerState.PLAYING && t - lastT >= 0.1 ? nearest(routine.frames, t) : null;
      if (ref) {
        lv = [0, 1].map((i) => people[i] ? similarity(dirs(people[i], cam.video.videoWidth / cam.video.videoHeight), ref.d) : 0);
        n++; lastT = t; lv.forEach((v, i) => sum[i] += v); onLive(lv, sum.map((s) => Math.round(n ? s / n * 100 : 0)));
      }
      drawCam(ctx, cam.video, people, lv.map((v) => v > 0.7 ? '#34c759' : v > 0.4 ? '#ffcc00' : '#ff3b30'));
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}
