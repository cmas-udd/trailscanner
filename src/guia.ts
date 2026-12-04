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

export type Guia = { parque: string; fuente: string; especies: GuiaEspecie[]; senderos: GuiaSendero[] };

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
      // Las fotos propias del equipo mandan; solo se completa lo que falta.
      if (img && "icon" in actual.img) actual.img = img;
      if (e.sens) actual.sensitive = true;
      continue;
    }
    species.push({
      id: e.id,
      name: e.n,
      scientific: e.s,
      group: e.g,
      kind: e.k,
      img: img ?? { icon: e.g },
      status: e.sens ? "Especie sensible" : "Registrada en iNaturalist",
      tone: e.sens ? "warn" : "ok",
      sensitive: e.sens,
      summary: `Observada ${e.obs} ${e.obs === 1 ? "vez" : "veces"} en ${parque?.name ?? "el parque"} según registros confirmados de iNaturalist.`,
      features: [],
      habitat: "",
      size: "",
      months: e.m,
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
