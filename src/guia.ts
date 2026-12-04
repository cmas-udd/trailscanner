// Guías de campo generadas desde iNaturalist (scripts/inat/especies_senderos.py).
// Se cargan antes de mostrar la app y se mezclan con el catálogo de data.ts:
// las especies y senderos del equipo se conservan y se completan con los datos reales.
import { parks, species, trails, type Freq, type Group, type Img, type Trail } from "./data";

type GuiaEspecie = {
  id: string;
  n: string;
  s: string;
  g: Group;
  k: string;
  obs: number;
  sens: boolean;
  m: number[];
  foto?: { archivo: string; credito?: string };
  /** Datos del libro de flora del parque (familia, forma de vida, floración, altura, ambientes, endémica). */
  fam?: string;
  forma?: string;
  flor?: number[];
  alt?: string;
  amb?: string[];
  end?: boolean;
  lib?: boolean;
};

type GuiaSendero = {
  id: string;
  nombre: string;
  km: number | null;
  observaciones: number;
  especies: [string, Freq][];
  nuevo?: boolean;
  path?: string;
  inicio?: [number, number];
  horas?: number;
  dificultad?: Trail["difficulty"];
};

export type Guia = { parque: string; fuente: string; fuente_libro?: string | null; especies: GuiaEspecie[]; senderos: GuiaSendero[] };

const nombresMes = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const listaMeses = (m: number[]) => {
  const n = m.map((i) => nombresMes[i - 1]);
  return n.length > 1 ? `${n.slice(0, -1).join(", ")} y ${n[n.length - 1]}` : n[0];
};

/** Resumen escrito con los datos de la especie (no copia textos del libro). */
function resumen(e: GuiaEspecie, parque: string, libro?: string | null) {
  const partes: string[] = [];
  if (e.forma || e.fam) {
    const forma = e.forma ?? e.k;
    const femenino = /^(Hierba|Planta|Gramínea)/.test(forma);
    const origen = e.end ? (femenino ? " endémica" : " endémico") : femenino ? " nativa" : " nativo";
    partes.push(`${forma}${origen}${e.fam ? ` de la familia ${e.fam}` : ""}.`);
  }
  if (e.flor?.length) partes.push(`Florece en ${listaMeses(e.flor)}.`);
  partes.push(`Observada ${e.obs} ${e.obs === 1 ? "vez" : "veces"} en ${parque} según registros confirmados de iNaturalist.`);
  if (e.lib && libro) partes.push("Floración, altura y ambientes según Domínguez (2012), Flora Nativa Torres del Paine.");
  return partes.join(" ");
}

/** Parques que tienen guía generada. */
export const parquesConGuia = ["torres-del-paine"];

const base = import.meta.env.BASE_URL;
export const urlGuia = (parque: string) => `${base}data/guia/${parque}.json`;

const guias: Record<string, Guia> = {};

/** Archivos que hay que guardar en el teléfono para usar la guía sin señal. */
export function archivosGuia(parque: string): string[] {
  const g = guias[parque];
  if (!g) return [];
  return [urlGuia(parque), ...g.especies.flatMap((e) => (e.foto ? [base + e.foto.archivo] : []))];
}

function aplicar(g: Guia) {
  const parque = parks.find((p) => p.id === g.parque);
  for (const e of g.especies) {
    const img: Img | null = e.foto ? { file: base + e.foto.archivo, credit: e.foto.credito } : null;
    const actual = species.find((s) => s.id === e.id);
    if (actual) {
      // Lo escrito por el equipo manda; solo se completa lo que falta.
      if (img && "icon" in actual.img) actual.img = img;
      if (e.sens) actual.sensitive = true;
      if (!actual.habitat && e.amb?.length) actual.habitat = e.amb.join(", ");
      if (!actual.size && e.alt) actual.size = `Hasta ${e.alt}`;
      continue;
    }
    species.push({
      id: e.id,
      name: e.n,
      scientific: e.s,
      group: e.g,
      kind: e.forma ?? e.k,
      img: img ?? { icon: e.g },
      status: e.sens ? "Especie sensible" : "Registrada en iNaturalist",
      tone: e.sens ? "warn" : "ok",
      sensitive: e.sens,
      summary: resumen(e, parque?.name ?? "el parque", g.fuente_libro),
      features: [],
      habitat: e.amb?.join(", ") ?? "",
      size: e.alt ? `Hasta ${e.alt}` : "",
      months: e.flor?.length ? e.flor : e.m,
      similar: [],
    });
  }

  for (const t of g.senderos) {
    const actual = trails.find((x) => x.id === t.id);
    if (actual) {
      // Lista real primero. En los senderos con datos de terreno del equipo (trazado GPX) se
      // mantienen las especies del equipo que iNaturalist no registró; en el resto, la lista de
      // referencia se reemplaza por la real.
      const ids = new Set(t.especies.map(([id]) => id));
      const delEquipo = actual.geo ? actual.species.filter(([id]) => !ids.has(id)) : [];
      actual.species = [...t.especies, ...delEquipo];
      continue;
    }
    if (!t.nuevo || !t.path) continue;
    const portada = t.especies.map(([id]) => species.find((s) => s.id === id)).find((s) => s && "file" in s.img);
    trails.push({
      id: t.id,
      parkId: g.parque,
      name: t.nombre,
      img: portada?.img ?? { icon: "Flora" },
      km: t.km ?? 0,
      hours: t.horas ?? 0,
      difficulty: t.dificultad ?? "Moderado",
      climb: null,
      habitats: [],
      description: `Trazado tomado de OpenStreetMap, ${(t.km ?? 0).toLocaleString("es-CL")} km por tramo. Duración y dificultad estimadas por la distancia, por confirmar con el equipo. Especies según ${t.observaciones} registros confirmados de iNaturalist a menos de 300 m del sendero.`,
      path: t.path,
      waypoints: [{ name: "Inicio", at: 0 }, { name: "Fin", at: 1 }],
      species: t.especies,
    });
  }

  if (parque) {
    parque.speciesCount = new Set(trails.filter((t) => t.parkId === parque.id).flatMap((t) => t.species.map(([id]) => id))).size;
  }
}

/** Carga las guías disponibles. Si falla (sin red y sin caché), la app sigue con el catálogo base. */
export async function cargarGuias() {
  await Promise.all(
    parquesConGuia.map(async (parque) => {
      try {
        const res = await fetch(urlGuia(parque));
        if (!res.ok) return;
        const g = (await res.json()) as Guia;
        guias[parque] = g;
        aplicar(g);
      } catch {
        // Sin guía: se usa el catálogo de data.ts.
      }
    }),
  );
}

export type Fuentes = {
  especies: number;
  conLibro: number;
  fotosEquipo: number;
  fotosInat: { licencia: string; cantidad: number }[];
  senderos: number;
  creditos: { especie: string; cientifico: string; credito: string }[];
};

/** Resumen de fuentes y créditos de las guías cargadas, para la pantalla de bibliografía. */
export function fuentesGuias(): Fuentes {
  const todas = Object.values(guias).flatMap((g) => g.especies);
  const licencias = new Map<string, number>();
  const creditos: Fuentes["creditos"] = [];
  let fotosEquipo = 0;
  for (const e of todas) {
    const c = e.foto?.credito;
    if (!c) continue;
    if (c === "Equipo Trail Scanner") {
      fotosEquipo++;
      continue;
    }
    const lic = /\((CC[^)]*)\)/.exec(c)?.[1] ?? (/CC BY-NC/.test(c) ? "CC BY-NC" : /CC0/.test(c) ? "CC0" : "CC BY");
    licencias.set(lic, (licencias.get(lic) ?? 0) + 1);
    creditos.push({ especie: e.n, cientifico: e.s, credito: c });
  }
  creditos.sort((a, b) => a.especie.localeCompare(b.especie, "es"));
  return {
    especies: todas.length,
    conLibro: todas.filter((e) => e.lib).length,
    fotosEquipo,
    fotosInat: [...licencias].map(([licencia, cantidad]) => ({ licencia, cantidad })).sort((a, b) => b.cantidad - a.cantidad),
    senderos: Object.values(guias).reduce((n, g) => n + g.senderos.length, 0),
    creditos,
  };
}

