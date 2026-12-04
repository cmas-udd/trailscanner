import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { getTrail } from "./data";
import { archivosGuia } from "./guia";

export type Route =
  | { name: "splash" } | { name: "language" } | { name: "login" } | { name: "permissions" }
  | { name: "home" } | { name: "explore"; view?: "Lista" | "Mapa" } | { name: "park"; id: string } | { name: "downloads" }
  | { name: "trail"; id: string } | { name: "guide"; trailId?: string; group?: "Fauna" | "Flora" | "Fungi" }
  | { name: "species"; id: string; trailId?: string }
  | { name: "tracking" } | { name: "camera" } | { name: "result" } | { name: "sighting"; speciesId: string; unsure?: boolean; answer?: Answer; aiSpeciesId?: string } | { name: "summary" }
  | { name: "journal" } | { name: "observation"; id: string } | { name: "profile" } | { name: "saved" }
  | { name: "publish"; id: string } | { name: "ranking" } | { name: "highlights" } | { name: "collaborators" } | { name: "settings" } | { name: "sources" };

export type Observation = {
  id: string;
  speciesId: string;
  trailId: string;
  date: number;
  photo?: string;
  confidence: number;
  count: number;
  behavior: string;
  notes: string;
  approx: boolean;
  shared?: boolean;
  /** confirmada: dijo que sí; sin-confirmar: "no sé"; corregida: dijo que no e indicó otra especie;
   *  descartada: dijo que no sin indicar cuál; validada: revisada por el equipo. */
  status: "validada" | "confirmada" | "sin-confirmar" | "corregida" | "descartada";
  /** Respuesta de la persona a la propuesta de la IA. */
  answer?: Answer;
  /** Especie que propuso la IA y sus tres mejores candidatas, para el mapa y para mejorar el modelo. */
  aiSpeciesId?: string;
  aiCandidates?: { id: string; score: number }[];
  lat?: number;
  lon?: number;
  accuracy?: number;
};

export type Answer = "si" | "no" | "nose";

export type SavedRoute = {
  id: string;
  trailId: string;
  date: number;
  km: number;
  seconds: number;
  observationIds: string[];
  state: "local" | "en-cola" | "publicada";
  title?: string;
};

export type Gps = { meters: number; progress: number; last?: [number, number]; accuracy?: number };
export type Active = { trailId: string; startedAt: number; demo: boolean; observationIds: string[]; gps?: Gps };

type Persisted = {
  onboarded: boolean;
  language: "es" | "en";
  userName: string;
  downloads: Record<string, boolean>;
  unlocked: string[];
  observations: Observation[];
  routes: SavedRoute[];
  active: Active | null;
  wifiOnly: boolean;
};

const day = 86_400_000;
const now = Date.now();
const seed: Persisted = {
  onboarded: false,
  language: "es",
  userName: "Javier",
  downloads: { "torres-del-paine": true },
  unlocked: [],
  wifiOnly: true,
  active: null,
  observations: [
    { id: "o1", speciesId: "guanaco", trailId: "mirador-cuernos", date: now - 9 * day, confidence: 0.97, count: 6, behavior: "Alimentándose", notes: "Manada cerca de la orilla.", approx: false, status: "validada" },
    { id: "o2", speciesId: "mata-barrosa", trailId: "mirador-cuernos", date: now - 9 * day, confidence: 0.91, count: 1, behavior: "En flor", notes: "", approx: false, status: "validada" },
    { id: "o3", speciesId: "notro", trailId: "base-torres", date: now - 4 * day, confidence: 0.88, count: 3, behavior: "En flor", notes: "Junto al puente.", approx: false, status: "confirmada" },
    { id: "o4", speciesId: "orq-porcelana", trailId: "base-torres", date: now - 4 * day, confidence: 0.74, count: 1, behavior: "En flor", notes: "Varias plantas en el borde del sendero.", approx: false, status: "sin-confirmar" },
  ],
  routes: [
    { id: "r1", trailId: "mirador-cuernos", date: now - 9 * day, km: 3.4, seconds: 4100, observationIds: ["o1", "o2"], state: "publicada", title: "Mañana en Mirador Cuernos" },
    { id: "r2", trailId: "base-torres", date: now - 4 * day, km: 20.1, seconds: 29400, observationIds: ["o3", "o4"], state: "local" },
  ],
};

const KEY = "elun-state-v2";
function load(): Persisted {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return { ...seed, ...JSON.parse(raw) };
  } catch {}
  return seed;
}

export type Capture = {
  photo?: string;
  size?: [number, number];
  candidates: { id: string; score: number; source?: "detector" | "similitud" }[];
  box?: { x: number; y: number; w: number; h: number };
  ms?: number;
};

/** Demo GPS: field time runs 20x so a route can be walked during a review. */
export const DEMO_SPEED = 20;
export function routeProgress(active: Active, at = Date.now()) {
  const trail = getTrail(active.trailId);
  if (!active.demo) {
    // GPS real: distancia acumulada y avance proyectado sobre el trazado del sendero.
    const seconds = Math.round((at - active.startedAt) / 1000);
    const km = (active.gps?.meters ?? 0) / 1000;
    return { seconds, km, progress: active.gps?.progress ?? Math.min(1, km / trail.km) };
  }
  const seconds = Math.round(((at - active.startedAt) / 1000) * DEMO_SPEED);
  const km = Math.min(trail.km, (seconds / 3600) * (trail.km / trail.hours));
  return { seconds, km, progress: km / trail.km };
}

export function haversine([a1, o1]: readonly number[], [a2, o2]: readonly number[]) {
  const r = (d: number) => (d * Math.PI) / 180;
  const h = Math.sin(r(a2 - a1) / 2) ** 2 + Math.cos(r(a1)) * Math.cos(r(a2)) * Math.sin(r(o2 - o1) / 2) ** 2;
  return 12_742_000 * Math.asin(Math.sqrt(h));
}

/** Avance (0 a 1) del punto mas cercano del trazado GPX a la posicion actual. */
function projectOnLine(line: readonly (readonly number[])[], pos: [number, number]) {
  let best = 0, bestD = Infinity;
  for (let i = 0; i < line.length; i++) {
    const d = haversine(line[i], pos);
    if (d < bestD) { bestD = d; best = i; }
  }
  return { progress: line.length > 1 ? best / (line.length - 1) : 0, off: bestD };
}

type Ctx = {
  state: Persisted;
  update: (fn: (s: Persisted) => Persisted) => void;
  route: Route;
  depth: number;
  push: (r: Route) => void;
  back: () => void;
  replace: (r: Route) => void;
  reset: (r: Route) => void;
  toast: string | null;
  notify: (msg: string) => void;
  capture: Capture | null;
  setCapture: (c: Capture | null) => void;
  progress: Record<string, number>;
  download: (parkId: string) => void;
  online: boolean;
};

const AppContext = createContext<Ctx | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<Persisted>(load);
  const [stack, setStack] = useState<Route[]>([{ name: "splash" }]);
  const [toast, setToast] = useState<string | null>(null);
  const [capture, setCapture] = useState<Capture | null>(null);
  const [progress, setProgress] = useState<Record<string, number>>({});
  const [online, setOnline] = useState(typeof navigator === "undefined" ? true : navigator.onLine);
  const toastTimer = useRef<number | undefined>(undefined);
  const depthRef = useRef(1);
  depthRef.current = stack.length;

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch {
      // Storage full (photos): keep working in memory.
    }
  }, [state]);

  useEffect(() => {
    const pop = () => setStack((s) => (s.length > 1 ? s.slice(0, -1) : s));
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener("popstate", pop);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    return () => {
      window.removeEventListener("popstate", pop);
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
    };
  }, []);

  const push = useCallback((r: Route) => {
    setStack((s) => [...s, r]);
    history.pushState({ elun: true }, "");
  }, []);
  const back = useCallback(() => {
    // The popstate listener pops the stack, so the device back button behaves the same.
    if (depthRef.current > 1) history.back();
  }, []);
  const replace = useCallback((r: Route) => setStack((s) => [...s.slice(0, -1), r]), []);
  const reset = useCallback((r: Route) => setStack([r]), []);
  const update = useCallback((fn: (s: Persisted) => Persisted) => setState(fn), []);

  const notify = useCallback((msg: string) => {
    setToast(msg);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2600);
  }, []);

  const download = useCallback((parkId: string) => {
    let value = 0;
    setProgress((p) => ({ ...p, [parkId]: 0 }));
    const files = archivosGuia(parkId);
    if (files.length > 0) {
      // Guía real: cada archivo pasa por el service worker, que lo guarda para usarlo sin señal.
      (async () => {
        let done = 0;
        let failed = 0;
        const queue = [...files];
        const worker = async () => {
          for (let file = queue.shift(); file; file = queue.shift()) {
            try {
              const res = await fetch(file);
              if (!res.ok) failed++;
            } catch {
              failed++;
            }
            done++;
            setProgress((p) => ({ ...p, [parkId]: done / files.length }));
          }
        };
        await Promise.all(Array.from({ length: 6 }, worker));
        setProgress((p) => {
          const next = { ...p };
          delete next[parkId];
          return next;
        });
        if (failed < files.length) setState((s) => ({ ...s, downloads: { ...s.downloads, [parkId]: true } }));
      })();
      return;
    }
    const timer = window.setInterval(() => {
      value = Math.min(1, value + 0.04 + Math.random() * 0.05);
      setProgress((p) => ({ ...p, [parkId]: value }));
      if (value >= 1) {
        window.clearInterval(timer);
        setProgress((p) => {
          const next = { ...p };
          delete next[parkId];
          return next;
        });
        setState((s) => ({ ...s, downloads: { ...s.downloads, [parkId]: true } }));
      }
    }, 140);
  }, []);

  // GPS real durante un recorrido (no demo). Funciona sin señal de datos: solo usa el receptor GPS.
  const tracking = state.active && !state.active.demo ? state.active.trailId : null;
  useEffect(() => {
    if (!tracking || !navigator.geolocation) return;
    const trail = getTrail(tracking);
    const id = navigator.geolocation.watchPosition(
      (pos) => {
        const here: [number, number] = [pos.coords.latitude, pos.coords.longitude];
        if (pos.coords.accuracy > 60) return; // ignora lecturas muy imprecisas
        setState((s) => {
          if (!s.active || s.active.demo) return s;
          const gps = s.active.gps ?? { meters: 0, progress: 0 };
          const step = gps.last ? haversine(gps.last, here) : 0;
          if (gps.last && step < 4) return s; // ruido con el telefono quieto
          const proj = trail.geo ? projectOnLine(trail.geo.line, here) : null;
          const progress = proj && proj.off < 250 ? Math.max(gps.progress, proj.progress) : Math.min(1, (gps.meters + step) / 1000 / trail.km);
          return { ...s, active: { ...s.active, gps: { meters: gps.meters + step, progress, last: here, accuracy: pos.coords.accuracy } } };
        });
      },
      () => {},
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 },
    );
    return () => navigator.geolocation.clearWatch(id);
  }, [tracking]);

  const value: Ctx = {
    state, update, route: stack[stack.length - 1], depth: stack.length, push, back, replace, reset,
    toast, notify, capture, setCapture, progress, download, online,
  };
  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp outside AppProvider");
  return ctx;
}

export function useTick(enabled: boolean, ms = 1000) {
  const [, setT] = useState(0);
  useEffect(() => {
    if (!enabled) return;
    const id = window.setInterval(() => setT((t) => t + 1), ms);
    return () => window.clearInterval(id);
  }, [enabled, ms]);
}

export const uid = () => Math.random().toString(36).slice(2, 10);

export function formatClock(seconds: number) {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function formatDate(ts: number) {
  return new Date(ts).toLocaleDateString("es-CL", { day: "numeric", month: "short" });
}
