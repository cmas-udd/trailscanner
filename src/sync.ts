// Envío de avistamientos a Firestore. Solo viaja el punto (especie, ubicación,
// fecha y la respuesta a la IA), nunca la foto ni las notas. Firestore guarda los
// envíos en el teléfono y los sube solo cuando hay conexión.
import { doc, serverTimestamp, setDoc, Timestamp } from "firebase/firestore";
import { getSpecies, getTrail } from "./data";
import { auth, db } from "./firebase";
import type { Observation } from "./store";

export const VERSION_APP = "0.2.0";
export const VERSION_MODELO = "patagonia-v0.3";

type Caja = { slug: string; bbox: [number, number, number, number] };
let cajas: Caja[] | null = null;

/** Recuadros de los parques con guía (data/parques/index.json), con 3 km de margen. */
async function parques(): Promise<Caja[]> {
  if (cajas) return cajas;
  try {
    const r = await fetch(`${import.meta.env.BASE_URL}data/parques/index.json`);
    const j = (await r.json()) as { parques: { slug: string; bbox: [number, number, number, number] | null }[] };
    const m = 0.03;
    cajas = j.parques
      .filter((p) => p.bbox)
      .map((p) => ({ slug: p.slug, bbox: [p.bbox![0] - m, p.bbox![1] - m, p.bbox![2] + m, p.bbox![3] + m] as [number, number, number, number] }));
  } catch {
    cajas = [];
  }
  return cajas;
}

/** Parque donde cae el punto, o null si está fuera de las áreas donde trabajamos. */
export async function parqueDe(lat: number, lon: number) {
  return (await parques()).find((p) => lon >= p.bbox[0] && lat >= p.bbox[1] && lon <= p.bbox[2] && lat <= p.bbox[3])?.slug ?? null;
}

/** Si la ubicación es aproximada, se redondea a ~1 km. */
const redondear = (v: number, aprox: boolean) => (aprox ? Math.round(v * 100) / 100 : Math.round(v * 1e5) / 1e5);

/**
 * Pone en cola el envío de un avistamiento. Devuelve el estado para la bitácora:
 * "en-cola" si se envió o se enviará con señal, "local" si se queda solo en el
 * teléfono (no se compartió, no tiene GPS o está fuera de los parques).
 */
export async function enviarAvistamiento(o: Observation): Promise<"en-cola" | "local"> {
  const u = auth.currentUser;
  if (!u || o.shared === false || o.lat == null || o.lon == null) return "local";
  const parque = await parqueDe(o.lat, o.lon);
  if (!parque) return "local";
  const s = getSpecies(o.speciesId);
  const datos = {
    uid: u.uid,
    especie: o.speciesId,
    cientifico: s?.scientific ?? "",
    especieIA: o.aiSpeciesId ?? o.speciesId,
    candidatas: (o.aiCandidates ?? []).slice(0, 3),
    respuesta: o.answer ?? "si",
    estado: o.status,
    confianza: Math.round(o.confidence * 1000) / 1000,
    cantidad: o.count,
    sendero: getTrail(o.trailId)?.id ?? o.trailId,
    parque,
    lat: redondear(o.lat, o.approx),
    lon: redondear(o.lon, o.approx),
    precision: o.approx ? 1000 : Math.round(o.accuracy ?? 0),
    aproximada: o.approx,
    fecha: Timestamp.fromMillis(o.date),
    creado: serverTimestamp(),
    modelo: VERSION_MODELO,
    app: VERSION_APP,
    anonimizado: false,
  };
  // No se espera la respuesta del servidor: sin señal la escritura queda en el teléfono.
  setDoc(doc(db, "avistamientos", o.id), datos).catch((e) => console.warn("No se pudo enviar el avistamiento", o.id, e));
  return "en-cola";
}
