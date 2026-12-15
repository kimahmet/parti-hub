// MediaPipe Pose Landmarker loader, shared by the hub (X, YouTube dance) and the Dans iframe.
// Everything ships with the app in mp/. Works over https, inside the native app and from file://:
// a file:// page cannot fetch(), so there the wasm and the model come from base64 script files.
const BUNDLED = typeof __BUNDLED__ !== 'undefined'; // set by build.mjs: the library is a classic script there
const isFile = () => globalThis.location?.protocol === 'file:';
const script = (src) => new Promise((res, rej) => {
  const s = Object.assign(document.createElement('script'), { src, onload: res, onerror: () => rej(new Error('Dosya açılamadı: ' + src)) });
  document.head.append(s);
});
const bytes = (b64) => { const s = atob(b64), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; };
const embedded = async (base, name, key) => { if (!globalThis[key]) await script(base + name); const u = bytes(globalThis[key]); delete globalThis[key]; return u; };

const memo = new Map();
const once = (k, f) => { if (!memo.has(k)) memo.set(k, f().catch((e) => { memo.delete(k); throw e; })); return memo.get(k); };

// base: URL of the mp/ folder, relative to the page ('mp/' in the hub, '../mp/' in dans/)
function assets(base) {
  return once('assets', async () => {
    const vision = BUNDLED ? (await script(base + 'vision.js'), globalThis.MPVision) : await import(new URL(base + 'vision_bundle.mjs', document.baseURI).href);
    // SIMD build only: every browser this app runs in has wasm SIMD (Safari 16.4+, Chrome 91+)
    const fileset = { wasmLoaderPath: base + 'wasm/vision_wasm_internal.js', wasmBinaryPath: base + 'wasm/vision_wasm_internal.wasm' };
    let model = { modelAssetPath: base + 'pose_landmarker_lite.task' };
    if (isFile()) {
      const [wasm, task] = await Promise.all([embedded(base, 'wasm.b64.js', '__MP_WASM'), embedded(base, 'model.b64.js', '__MP_MODEL')]);
      fileset.wasmBinaryPath = URL.createObjectURL(new Blob([wasm], { type: 'application/wasm' }));
      model = { modelAssetBuffer: task };
    }
    return { vision, fileset, model };
  });
}

export function landmarker(numPoses, base = 'mp/', delegate) {
  return once('lm' + numPoses, async () => {
    const { vision, fileset, model } = await assets(base);
    const opt = (d) => ({ baseOptions: { ...model, delegate: d }, runningMode: 'VIDEO', numPoses, minPoseDetectionConfidence: 0.5, minPosePresenceConfidence: 0.5, minTrackingConfidence: 0.5 });
    if (delegate === 'CPU') return vision.PoseLandmarker.createFromOptions(fileset, opt('CPU'));
    try { return await vision.PoseLandmarker.createFromOptions(fileset, opt('GPU')); }
    catch (e) { console.warn('GPU delegate failed, using CPU', e); return vision.PoseLandmarker.createFromOptions(fileset, opt('CPU')); }
  });
}
