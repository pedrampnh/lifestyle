// Inline Web Worker. Only the model files are downloaded, never the user's photo.
const SIDE = 320;
const ORT = "https://cdn.jsdelivr.net/npm/onnxruntime-web@1.22.0/dist/";
const MODEL = "https://huggingface.co/edgetools/u2netp/resolve/25dee37ab19c5b6ad64ba6578eba63f1ae07720c/";

export type MaskInput = {
  base: string;
  source: ImageData;
  thumbnail?: ImageData;
  cloud?: ImageData;
  kind: "photo" | "alpha" | "legacy";
};

type Method = "local" | "cloud" | "alpha" | "legacy";
export type MaskResult = {
  image: ImageData;
  method: Method;
  left: number;
  top: number;
  width: number;
  height: number;
};

// Public assets are preferred. Pinned mirrors allow a source-only installation.
async function asset(base: string, file: string, mirror: string, digest: string) {
  const url = new URL(file, base).href;
  const cache = typeof caches !== "undefined" ? await caches.open("zy-garage-ai-v1").catch(() => null) : null;
  const valid = async (bytes: ArrayBuffer) => {
    const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
    return Array.from(hash, b => b.toString(16).padStart(2, "0")).join("") === digest;
  };
  const saved = await cache?.match(url).catch(() => null);
  if (saved) {
    const bytes = await saved.arrayBuffer();
    if (await valid(bytes)) return bytes;
  }
  for (const src of [url, mirror + file]) {
    try {
      const response = await fetch(src, { credentials: "omit", referrerPolicy: "no-referrer", signal: AbortSignal.timeout(30_000) });
      if (!response.ok) continue;
      const bytes = await response.arrayBuffer();
      if (!await valid(bytes)) continue;
      await cache?.put(url, new Response(bytes)).catch(() => {});
      return bytes;
    } catch { /* Try the verified mirror if the local asset is missing. */ }
  }
  throw new Error(`Could not load ${file}`);
}

async function loadModel(base: string) {
  const [module, loader, wasm, weights] = await Promise.all([
    asset(base, "ort.wasm.bundle.min.mjs", ORT, "e53392ea5f0e654acf1866c16564b340661ed5d238f692c3c2bd40b940f924a2"),
    asset(base, "ort-wasm-simd-threaded.mjs", ORT, "30dd851d9c00622940500f71ddd2ff8820c5cb65270816080175b958705385a8"),
    asset(base, "ort-wasm-simd-threaded.wasm", ORT, "71aef04959c5c1b6de461b6538e2058e306610034a85aad2742d0c7fd4533fe4"),
    asset(base, "u2netp.onnx", MODEL, "309c8469258dda742793dce0ebea8e6dd393174f89934733ecc8b14c76f4ddd8"),
  ]);
  const src = URL.createObjectURL(new Blob([module], { type: "text/javascript" }));
  const mjs = URL.createObjectURL(new Blob([loader], { type: "text/javascript" }));
  const binary = URL.createObjectURL(new Blob([wasm], { type: "application/wasm" }));
  try {
    const ort = await import(/* @vite-ignore */ src);
    ort.env.wasm.numThreads = 1;
    ort.env.wasm.wasmPaths = { mjs, wasm: binary };
    const session = await ort.InferenceSession.create(new Uint8Array(weights), { executionProviders: ["wasm"] });
    const output = session.outputNames[0];
    return async (pixels: Uint8ClampedArray): Promise<Float32Array> => {
      const count = SIDE * SIDE;
      const x = new Float32Array(3 * count);
      let peak = 1;
      for (let i = 0; i < pixels.length; i += 4) peak = Math.max(peak, pixels[i], pixels[i + 1], pixels[i + 2]);
      for (let i = 0; i < count; i++) {
        x[i] = (pixels[4 * i] / peak - 0.485) / 0.229;
        x[i + count] = (pixels[4 * i + 1] / peak - 0.456) / 0.224;
        x[i + count * 2] = (pixels[4 * i + 2] / peak - 0.406) / 0.225;
      }
      const input = new ort.Tensor("float32", x, [1, 3, SIDE, SIDE]);
      const outputs = await session.run({ [session.inputNames[0]]: input }, [output]);
      return outputs[output].data;
    };
  } finally {
    URL.revokeObjectURL(src);
    URL.revokeObjectURL(mjs);
    URL.revokeObjectURL(binary);
  }
}

let model: ReturnType<typeof loadModel> | undefined;

// Separable sliding windows keep the guided edge filter linear in the pixel count.
function average(values: Float32Array, scratch: Float32Array, w: number, h: number, radius: number) {
  for (let y = 0; y < h; y++) {
    const start = y * w;
    let sum = 0;
    for (let x = -radius; x < w; x++) {
      if (x + radius < w) sum += values[start + x + radius];
      if (x > radius) sum -= values[start + x - radius - 1];
      if (x >= 0) scratch[start + x] = sum / (Math.min(x + radius, w - 1) - Math.max(0, x - radius) + 1);
    }
  }
  for (let x = 0; x < w; x++) {
    let sum = 0;
    for (let y = -radius; y < h; y++) {
      if (y + radius < h) sum += scratch[(y + radius) * w + x];
      if (y > radius) sum -= scratch[(y - radius - 1) * w + x];
      if (y >= 0) values[y * w + x] = sum / (Math.min(y + radius, h - 1) - Math.max(0, y - radius) + 1);
    }
  }
}

function localAlpha(source: ImageData, prediction: Float32Array) {
  let low = 1, high = 0;
  for (const p of prediction) {
    low = Math.min(low, p);
    high = Math.max(high, p);
  }
  if (!(high > 0.6 && high - low > 0.45)) return null;

  const { width: w, height: h, data } = source;
  const pixels = w * h;
  const guide = new Uint8Array(pixels);
  const mean = new Float32Array(pixels);
  const prob = new Float32Array(pixels);
  const a = new Float32Array(pixels);
  const b = new Float32Array(pixels);
  for (let y = 0; y < h; y++) {
    const sy = Math.max(0, Math.min(SIDE - 1.001, (y + 0.5) * SIDE / h - 0.5));
    const dy = sy - Math.floor(sy);
    for (let x = 0; x < w; x++) {
      const sx = Math.max(0, Math.min(SIDE - 1.001, (x + 0.5) * SIDE / w - 0.5));
      const dx = sx - Math.floor(sx);
      const k = Math.floor(sy) * SIDE + Math.floor(sx);
      const above = prediction[k] * (1 - dx) + prediction[k + 1] * dx;
      const below = prediction[k + SIDE] * (1 - dx) + prediction[k + SIDE + 1] * dx;
      const i = y * w + x;
      const p = (above * (1 - dy) + below * dy - low) / (high - low);
      const luma = (77 * data[4 * i] + 150 * data[4 * i + 1] + 29 * data[4 * i + 2]) >> 8;
      guide[i] = mean[i] = luma;
      prob[i] = p;
      a[i] = luma * luma;
      b[i] = luma * p;
    }
  }
  // Refine the upsampled matte using the original high-resolution edges, not a paint colour key.
  const scratch = new Float32Array(pixels);
  const blur = (v: Float32Array) => average(v, scratch, w, h, Math.max(2, Math.round(Math.max(w, h) / 230)));
  blur(mean); blur(prob); blur(a); blur(b);
  for (let i = 0; i < pixels; i++) {
    a[i] = (b[i] - mean[i] * prob[i]) / (a[i] - mean[i] * mean[i] + 48);
    b[i] = prob[i] - a[i] * mean[i];
  }
  blur(a); blur(b);
  const alpha = new Uint8ClampedArray(pixels);
  for (let i = 0; i < pixels; i++) {
    const p = Math.max(0, Math.min(1, (a[i] * guide[i] + b[i] - 0.37) / 0.43));
    alpha[i] = 255 * p * p * (3 - 2 * p);
  }
  return alpha;
}

function alphaOf({ data, width, height }: ImageData) {
  const alpha = new Uint8ClampedArray(width * height);
  for (let i = 0; i < alpha.length; i++) alpha[i] = data[4 * i + 3];
  return alpha;
}

// Follow alpha connectivity only. A similar colour on the hood and the floor is irrelevant.
export function applyMatte(image: ImageData, alpha: Uint8ClampedArray, method: Method): MaskResult | null {
  const { width: w, height: h, data } = image;
  const size = w * h;
  const native = method === "alpha" || method === "legacy";
  if (size !== alpha.length || w < 16 || h < 16) return null;
  const mask = new Uint8Array(size);
  const queue = new Int32Array(size);
  let total = 0;
  for (let i = 0; i < size; i++) {
    if (alpha[i] >= 128) { mask[i] = 1; total++; }
  }
  if (total < size * 0.035 || total > size * 0.92) return null;

  function flood(start: number, from: number, to: number) {
    if (mask[start] !== from) return 0;
    let end = 0;
    const add = (i: number) => {
      if (mask[i] === from) { mask[i] = to; queue[end++] = i; }
    };
    add(start);
    for (let j = 0; j < end; j++) {
      const i = queue[j];
      if (i % w !== 0) add(i - 1);
      if (i % w !== w - 1) add(i + 1);
      if (i >= w) add(i - w);
      if (i < size - w) add(i + w);
    }
    return end;
  }

  let best = 0, seed = 0;
  for (let i = 0; i < size; i++) {
    if (mask[i] !== 1) continue;
    const count = flood(i, 1, 2);
    if (count > best) { best = count; seed = i; }
  }
  if (best < total * (method === "legacy" ? 0.98 : 0.8)) return null;
  flood(seed, 2, 3);
  let x0 = w, x1 = 0, y0 = h, y1 = 0;
  for (let i = 0; i < size; i++) {
    if (mask[i] !== 3) { mask[i] = 0; continue; }
    const x = i % w, y = Math.floor(i / w);
    x0 = Math.min(x, x0); x1 = Math.max(x, x1);
    y0 = Math.min(y, y0); y1 = Math.max(y, y1);
  }
  const width = x1 - x0 + 1, height = y1 - y0 + 1;
  const fill = best / (width * height);
  if (width / height < 0.68 || width / height > 5 || fill < 0.44 || fill > 0.97) return null;

  // 1 is exterior (including the gaps between wheels); 0 is an enclosed hole.
  for (let x = 0; x < w; x++) {
    flood(x, 0, 1); flood(size - w + x, 0, 1);
  }
  for (let y = 0; y < h; y++) {
    flood(y * w, 0, 1); flood(y * w + w - 1, 0, 1);
  }
  let holes = 0, broken = 0;
  for (let y = y0; y <= y1; y++) {
    let first = w, last = -1, solid = 0;
    for (let x = x0; x <= x1; x++) {
      const pixel = mask[y * w + x];
      if (!pixel) holes++;
      if (pixel === 1 || (!pixel && native)) continue;
      first = Math.min(first, x); last = x; solid++;
    }
    const row = (y - y0) / height;
    if (row > 0.37 && row < 0.72 && (solid < 0.5 * width || last - first + 1 - solid > width * 0.09)) broken++;
  }
  // Old RGB cutouts have actually lost pixels: never fill these with black.
  if (holes > best * (method === "legacy" ? 0.004 : 0.11) || broken > height * 0.045) return null;

  for (let i = 0; i < size; i++) {
    let opacity = alpha[i];
    if (mask[i] === 1) {
      // Preserve only the antialiased fringe of the main subject, not loose islands.
      if (opacity >= 128 || (mask[i - 1] !== 3 && mask[i + 1] !== 3 && mask[i - w] !== 3 && mask[i + w] !== 3)) opacity = 0;
    } else if (!native && (mask[i] === 0 || (mask[i - 1] !== 1 && mask[i + 1] !== 1 && mask[i - w] !== 1 && mask[i + w] !== 1))) {
      opacity = 255;
    }
    data[4 * i + 3] = opacity;
  }
  const left = Math.max(0, x0 - 1), top = Math.max(0, y0 - 1);
  return { image, method, left, top, width: Math.min(w, x1 + 2) - left, height: Math.min(h, y1 + 2) - top };
}

async function isolate({ base, source, thumbnail, cloud, kind }: MaskInput) {
  if (kind !== "photo") return applyMatte(source, alphaOf(source), kind);
  if (cloud) {
    const cut = applyMatte(source, alphaOf(cloud), "cloud");
    if (cut) return cut;
  }
  if (!thumbnail) return null;
  model ??= loadModel(base);
  const run = await model;
  const alpha = localAlpha(source, await run(thumbnail.data));
  return alpha ? applyMatte(source, alpha, "local") : null;
}

if (typeof self !== "undefined" && typeof document === "undefined") {
  self.onmessage = async (event: MessageEvent<MaskInput>) => {
    try {
      const result = await isolate(event.data);
      self.postMessage({ result }, { transfer: result ? [result.image.data.buffer] : [] });
    } catch (error) {
      model = undefined;
      self.postMessage({ error: String(error) });
    }
  };
}
