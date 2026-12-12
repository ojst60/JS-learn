// The natural voice: Kokoro-82M (Apache-2.0, hexgrad), run in the browser by kokoro-js and Transformers.js.
// Module worker, so the page stays smooth while it synthesises. The model downloads once (from the Hugging Face hub)
// and the browser's Cache Storage keeps it for the next visit.
//
// Messages in:  { type: "load", prefer: "auto" | "wasm" }
//               { type: "speak", id, text, voice }
//               { type: "cancel", ids }              drop queued requests the reader no longer needs
// Messages out: { type: "progress", file, loaded, total }
//               { type: "ready", device, dtype, warmMs }
//               { type: "audio", id, pcm (Float32Array, transferred), sampleRate, ms }
//               { type: "error", id?, message, stage }
import { KokoroTTS } from "./vendor/kokoro.web.js";

const MODEL = "onnx-community/Kokoro-82M-v1.0-ONNX";
let tts = null;
const queue = [];
let busy = false;

const timeout = (ms, message) => new Promise((_, reject) => setTimeout(() => reject(new Error(message)), ms));

async function load(prefer) {
  let device = "wasm";
  let dtype = "q8";   // 92 MB, the fastest choice on the CPU
  try {
    // A GPU runs Kokoro several times faster than real time. fp16 halves the download (163 MB) where the GPU
    // supports 16-bit floats; otherwise fp32 (326 MB). Kokoro's own notes advise against quantised models on WebGPU.
    if (prefer !== "wasm" && self.navigator?.gpu) {
      const adapter = await Promise.race([navigator.gpu.requestAdapter(), timeout(4000, "no GPU adapter")]).catch(() => null);
      if (adapter) { device = "webgpu"; dtype = adapter.features.has("shader-f16") ? "fp16" : "fp32"; }
    }
    tts = await KokoroTTS.from_pretrained(MODEL, {
      dtype, device,
      progress_callback: (p) => { if (p.status === "progress" || p.status === "done") postMessage({ type: "progress", file: p.file, loaded: p.loaded ?? 0, total: p.total ?? 0, done: p.status === "done" }); },
    });
    // The first run compiles the GPU shaders. A run that never finishes (seen in some headless browsers) means this
    // device cannot use the GPU path: the reader then starts a fresh worker on the CPU.
    const t0 = performance.now();
    await Promise.race([tts.generate("Ready.", { voice: "af_heart" }), timeout(device === "webgpu" ? 30000 : 90000, `the first ${device} run did not finish`)]);
    postMessage({ type: "ready", device, dtype, warmMs: Math.round(performance.now() - t0) });
  } catch (e) {
    postMessage({ type: "error", stage: "load", device, message: String(e?.message ?? e) });
  }
}

// Kokoro leaves a little silence at each end; trim it so the reader decides the pauses.
function trim(pcm, sampleRate) {
  const threshold = 0.004;
  const margin = Math.round(sampleRate * 0.03);
  let a = 0;
  let b = pcm.length - 1;
  while (a < b && Math.abs(pcm[a]) < threshold) a++;
  while (b > a && Math.abs(pcm[b]) < threshold) b--;
  return pcm.slice(Math.max(0, a - margin), Math.min(pcm.length, b + margin));
}

async function pump() {
  if (busy || !tts) return;
  busy = true;
  while (queue.length) {
    const job = queue.shift();
    const t0 = performance.now();
    try {
      const out = await tts.generate(job.text, { voice: job.voice });
      const pcm = trim(out.audio, out.sampling_rate);
      postMessage({ type: "audio", id: job.id, pcm, sampleRate: out.sampling_rate, ms: Math.round(performance.now() - t0) }, [pcm.buffer]);
    } catch (e) {
      postMessage({ type: "error", stage: "speak", id: job.id, message: String(e?.message ?? e) });
    }
  }
  busy = false;
}

self.onmessage = ({ data }) => {
  if (data.type === "load") load(data.prefer);
  else if (data.type === "speak") { queue.push(data); pump(); }
  else if (data.type === "cancel") {
    const drop = new Set(data.ids);
    for (let i = queue.length - 1; i >= 0; i--) if (drop.has(queue[i].id)) queue.splice(i, 1);
  }
};
