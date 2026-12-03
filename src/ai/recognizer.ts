/**
 * Reconocimiento de especies en el dispositivo (edge AI).
 *
 * Un solo modelo ONNX (YOLOv5m del proyecto "floresypumas", cuantizado a int8) entrega dos salidas:
 *  1. output0: detecciones de las 10 clases entrenadas (cajas + confianza).
 *  2. embedding: vector de 768 valores que describe la imagen. Se compara con la galeria de
 *     referencia construida con las fotos propias del proyecto (scripts/build_assets.py), lo que
 *     permite sugerir especies que el detector todavia no conoce.
 *
 * Todo corre con ONNX Runtime Web (WebAssembly) dentro de la app. No se envia nada a internet.
 */
import * as ort from "onnxruntime-web/wasm";

const BASE = import.meta.env.BASE_URL;
const SIZE = 416;

/** Clases del modelo entrenado (floresypumas.yaml) y su especie en el catalogo. */
export const MODEL_CLASSES = ["Flowes", "Zapatitos", "astroemeria", "chilco", "gotadesangre", "notro", "orqLitoral", "orqPorcelana", "puma", "pumaCub"] as const;
const CLASS_TO_SPECIES: (string | null)[] = [null, "zapatito", "amancay", "chilco", "gota-de-sangre", "notro", "orq-litoral", "orq-porcelana", "puma", "puma"];

export type Box = { x: number; y: number; w: number; h: number }; // fracciones de la foto original
export type Candidate = { id: string; score: number; source: "detector" | "similitud" };
export type Recognition = {
  candidates: Candidate[];
  box?: Box;
  detections: { id: string | null; label: string; score: number; box: Box }[];
  ms: number;
};
export type Context = { trailSpecies?: { id: string; freq: string }[]; month?: number; seasonOf?: (id: string) => number[] | undefined };

let session: Promise<ort.InferenceSession> | null = null;
let gallery: Promise<{ dim: number; labels: string[]; vectors: Float32Array }> | null = null;

function configure() {
  // Vite empaqueta el .wasm de ONNX Runtime junto a la app: funciona sin conexion.
  // Los WebView de Android/iOS no tienen SharedArrayBuffer: un hilo funciona en todos.
  ort.env.wasm.numThreads = typeof crossOriginIsolated !== "undefined" && crossOriginIsolated ? Math.min(4, navigator.hardwareConcurrency || 1) : 1;
}

/** Carga el modelo y la galeria una sola vez. Se puede llamar antes de abrir la camara para precalentar. */
export function warmUp() {
  if (!session) {
    configure();
    session = ort.InferenceSession.create(`${BASE}models/trailscanner.onnx`, { executionProviders: ["wasm"], graphOptimizationLevel: "all" });
    session.catch(() => (session = null));
  }
  if (!gallery) {
    gallery = (async () => {
      const [meta, bin] = await Promise.all([
        fetch(`${BASE}models/gallery.json`).then((r) => r.json()),
        fetch(`${BASE}models/gallery.bin`).then((r) => r.arrayBuffer()),
      ]);
      const raw = new Int8Array(bin);
      const vectors = new Float32Array(raw.length);
      for (let i = 0; i < meta.labels.length; i++) {
        let n = 0;
        for (let j = 0; j < meta.dim; j++) n += raw[i * meta.dim + j] ** 2;
        n = Math.sqrt(n) || 1;
        for (let j = 0; j < meta.dim; j++) vectors[i * meta.dim + j] = raw[i * meta.dim + j] / n;
      }
      return { dim: meta.dim, labels: meta.labels as string[], vectors };
    })();
    gallery.catch(() => (gallery = null));
  }
  return Promise.all([session, gallery]);
}

/** Letterbox a 416x416 (igual que en el entrenamiento) y tensor NCHW en [0,1]. */
function toTensor(src: CanvasImageSource, sw: number, sh: number, crop?: Box) {
  const sx = crop ? crop.x * sw : 0, sy = crop ? crop.y * sh : 0;
  const cw = crop ? crop.w * sw : sw, ch = crop ? crop.h * sh : sh;
  const r = Math.min(SIZE / cw, SIZE / ch);
  const nw = Math.round(cw * r), nh = Math.round(ch * r);
  const px = Math.floor((SIZE - nw) / 2), py = Math.floor((SIZE - nh) / 2);
  const canvas = document.createElement("canvas");
  canvas.width = SIZE;
  canvas.height = SIZE;
  const g = canvas.getContext("2d", { willReadFrequently: true })!;
  g.fillStyle = "rgb(114,114,114)";
  g.fillRect(0, 0, SIZE, SIZE);
  g.drawImage(src, sx, sy, cw, ch, px, py, nw, nh);
  const { data } = g.getImageData(0, 0, SIZE, SIZE);
  const plane = SIZE * SIZE;
  const t = new Float32Array(3 * plane);
  for (let i = 0; i < plane; i++) {
    t[i] = data[i * 4] / 255;
    t[plane + i] = data[i * 4 + 1] / 255;
    t[2 * plane + i] = data[i * 4 + 2] / 255;
  }
  return { tensor: new ort.Tensor("float32", t, [1, 3, SIZE, SIZE]), r, px, py, cw, ch };
}

function iou(a: Box, b: Box) {
  const x1 = Math.max(a.x, b.x), y1 = Math.max(a.y, b.y);
  const x2 = Math.min(a.x + a.w, b.x + b.w), y2 = Math.min(a.y + a.h, b.y + b.h);
  const inter = Math.max(0, x2 - x1) * Math.max(0, y2 - y1);
  return inter / (a.w * a.h + b.w * b.h - inter || 1);
}

function decode(out: Float32Array, rows: number, cols: number, prep: ReturnType<typeof toTensor>, sw: number, sh: number) {
  const found: { cls: number; score: number; box: Box }[] = [];
  for (let i = 0; i < rows; i++) {
    const o = i * cols;
    const obj = out[o + 4];
    if (obj < 0.2) continue;
    let cls = 0, best = 0;
    for (let c = 5; c < cols; c++) if (out[o + c] > best) { best = out[o + c]; cls = c - 5; }
    const score = obj * best;
    if (score < 0.3) continue;
    // De la imagen 416 a la foto original.
    const cx = (out[o] - prep.px) / prep.r, cy = (out[o + 1] - prep.py) / prep.r;
    const w = out[o + 2] / prep.r, h = out[o + 3] / prep.r;
    const x = Math.max(0, cx - w / 2), y = Math.max(0, cy - h / 2);
    found.push({ cls, score, box: { x: x / sw, y: y / sh, w: Math.min(sw - x, w) / sw, h: Math.min(sh - y, h) / sh } });
  }
  found.sort((a, b) => b.score - a.score);
  const kept: typeof found = [];
  for (const f of found) if (!kept.some((k) => k.cls === f.cls && iou(k.box, f.box) > 0.45)) kept.push(f);
  return kept.slice(0, 20);
}

/** Similitud coseno con la galeria: mejor coincidencia por especie. */
function similar(embedding: Float32Array, g: Awaited<NonNullable<typeof gallery>>) {
  const best = new Map<string, number>();
  for (let i = 0; i < g.labels.length; i++) {
    let dot = 0;
    for (let j = 0; j < g.dim; j++) dot += embedding[j] * g.vectors[i * g.dim + j];
    if (dot > (best.get(g.labels[i]) ?? -1)) best.set(g.labels[i], dot);
  }
  return best;
}

const FREQ_WEIGHT: Record<string, number> = { Frecuente: 1.15, Estacional: 1.05, Posible: 1, Rara: 0.85 };

export async function recognize(src: CanvasImageSource, sw: number, sh: number, ctx: Context = {}): Promise<Recognition> {
  const t0 = performance.now();
  const [sess, g] = await warmUp();
  const full = toTensor(src, sw, sh);
  const res = await sess.run({ images: full.tensor });
  const out0 = res.output0;
  const [, rows, cols] = out0.dims as number[];
  const found = decode(out0.data as Float32Array, rows, cols, full, sw, sh);
  const top = found[0];

  // Embedding: del recorte de la mejor deteccion si existe (enfoca la especie), si no de la foto completa.
  const fullEmbedding = res.embedding.data as Float32Array;
  let embedding = fullEmbedding;
  if (top && top.box.w * top.box.h < 0.8) {
    const pad = 0.08;
    const crop = {
      x: Math.max(0, top.box.x - pad * top.box.w), y: Math.max(0, top.box.y - pad * top.box.h),
      w: Math.min(1, top.box.w * (1 + 2 * pad)), h: Math.min(1, top.box.h * (1 + 2 * pad)),
    };
    crop.w = Math.min(crop.w, 1 - crop.x);
    crop.h = Math.min(crop.h, 1 - crop.y);
    const second = await sess.run({ images: toTensor(src, sw, sh, crop).tensor });
    embedding = second.embedding.data as Float32Array;
  }
  // Similitud de la foto completa y del recorte: se queda con la mejor por especie (el recorte enfoca,
  // la foto completa conserva el contexto, por ejemplo el paisaje de estepa de un guanaco).
  const sims = similar(embedding, g);
  if (embedding !== fullEmbedding) for (const [id, v] of similar(fullEmbedding, g)) if (v > (sims.get(id) ?? -1)) sims.set(id, v);

  // Fusion calibrada con imagenes de validacion: la similitud (fotos propias + recortes del entrenamiento)
  // compite con el detector. Asi se evita que el detector, que solo conoce 10 clases, afirme por ejemplo
  // "puma" frente a un guanaco o "orquidea del litoral" frente a cualquier flor amarilla.
  const T = 0.08, BETA = 4;
  const det = new Map<string, number>();
  for (const f of found) {
    const id = CLASS_TO_SPECIES[f.cls];
    if (id && f.score > (det.get(id) ?? 0)) det.set(id, f.score);
  }
  const ids = [...new Set([...sims.keys(), ...det.keys()])];
  const logits = ids.map((id) => (sims.get(id) ?? 0.3) / T + BETA * (det.get(id) ?? 0));
  const maxL = Math.max(...logits);
  let probs = logits.map((l) => Math.exp(l - maxL));
  // Contexto del sendero y la temporada: ajusta, no reemplaza, lo que ve el modelo.
  probs = probs.map((p, i) => {
    const id = ids[i];
    if (ctx.trailSpecies) p *= FREQ_WEIGHT[ctx.trailSpecies.find((s) => s.id === id)?.freq ?? ""] ?? 0.6;
    const season = ctx.seasonOf?.(id);
    if (ctx.month && season && season.length < 12 && !season.includes(ctx.month)) p *= 0.8;
    return p;
  });
  const total = probs.reduce((a, b) => a + b, 0);
  const scores = new Map(ids.map((id, i) => [id, { score: probs[i] / total, source: ((det.get(id) ?? 0) >= 0.3 ? "detector" : "similitud") as Candidate["source"] }]));

  const candidates = [...scores.entries()]
    .map(([id, v]) => ({ id, score: Math.min(0.99, v.score), source: v.source }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);

  return {
    candidates,
    box: top?.box,
    detections: found.map((f) => ({ id: CLASS_TO_SPECIES[f.cls], label: MODEL_CLASSES[f.cls], score: f.score, box: f.box })),
    ms: Math.round(performance.now() - t0),
  };
}
