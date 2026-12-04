import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle, ArrowLeft, BookOpen, BrainCircuit, Camera, Check, ChevronRight, Compass, Flag, HelpCircle, Image as ImageIcon,
  Lock, MapPin, Minus, Plus, ShieldCheck, Sparkles, X,
} from "lucide-react";
import { getSpecies, getTrail, parks, species as allSpecies, trails } from "../data";
import { formatClock, routeProgress, uid, useApp, useTick, type Answer, type Observation } from "../store";
import { FreqTag, Illustration, Photo, Sheet, TrailMap } from "../ui";
import { recognize, warmUp } from "../ai/recognizer";
import { enviarAvistamiento } from "../sync";

export function Tracking() {
  const { state, push, back, depth, reset, replace } = useApp();
  const active = state.active;
  useTick(!!active);
  const [sheet, setSheet] = useState<null | "guide" | "end">(null);

  if (!active) {
    return (
      <div className="screen screen--plain center-state">
        <Illustration><Compass size={30} /></Illustration>
        <h2>No hay un recorrido en curso</h2>
        <p>Elige un sendero descargado para comenzar.</p>
        <button className="btn btn--primary" onClick={() => reset({ name: "explore" })}>Explorar senderos</button>
      </div>
    );
  }

  const trail = getTrail(active.trailId);
  const { km, seconds, progress } = routeProgress(active);
  const next = trail.waypoints.find((w) => w.at > progress + 0.001);
  const likely = trail.species.filter(([, f]) => f !== "Rara");
  const [nearId, nearFreq] = likely[Math.min(likely.length - 1, Math.floor(progress * likely.length))];
  const near = getSpecies(nearId);
  const arrived = progress >= 1;

  return (
    <div className="screen tracking">
      <TrailMap trail={trail} progress={progress} className="trail-map--full" labels fit="meet" />
      <header className="tracking__top">
        <button className="round-btn" aria-label="Volver" onClick={() => (depth > 1 ? back() : reset({ name: "home" }))}><ArrowLeft size={20} /></button>
        <div className="tracking__title">
          <strong>{trail.name}</strong>
          <small>{active.demo ? "Simulación de GPS" : active.gps?.last ? `GPS activo · ±${Math.round(active.gps.accuracy ?? 0)} m` : "Buscando señal GPS…"}</small>
        </div>
        <span className="compass" aria-label="Norte"><Compass size={20} /><b>N</b></span>
      </header>

      <section className="track-panel">
        <div className="track-panel__status">
          <span className="pulse-dot" />
          <p><small>{arrived ? "Llegaste al destino" : "Recorrido activo"}</small><strong>{arrived ? trail.waypoints[trail.waypoints.length - 1].name : `Hacia ${next?.name ?? "el destino"}`}</strong></p>
          <span className="muted">{Math.round(progress * 100)}%</span>
        </div>
        <div className="track-stats">
          <span><strong>{km.toFixed(1)}</strong><small>km</small></span>
          <span><strong>{formatClock(seconds)}</strong><small>tiempo</small></span>
          <span><strong>{active.observationIds.length}</strong><small>avistamientos</small></span>
        </div>
        <button className="near" onClick={() => push({ name: "species", id: near.id, trailId: trail.id })}>
          <Photo img={near.img} className="near__photo" />
          <span><small>Probable en este tramo</small><strong>{near.name}</strong></span>
          <FreqTag freq={nearFreq} />
        </button>
        <div className="track-actions">
          <button onClick={() => setSheet("guide")}><BookOpen size={20} /><small>Guía</small></button>
          <button className="track-actions__cam" onClick={() => push({ name: "camera" })} aria-label="Identificar especie"><Camera size={26} /></button>
          <button onClick={() => setSheet("end")}><Flag size={20} /><small>Terminar</small></button>
        </div>
      </section>

      <Sheet open={sheet === "guide"} onClose={() => setSheet(null)} title={`Especies · ${trail.name}`}>
        <div className="species-grid species-grid--3">
          {trail.species.map(([sid, freq]) => {
            const s = getSpecies(sid);
            return (
              <button key={sid} className="species-card" onClick={() => { setSheet(null); push({ name: "species", id: sid, trailId: trail.id }); }}>
                <Photo img={s.img} className="species-card__photo species-card__photo--sm"><FreqTag freq={freq} /></Photo>
                <span><strong>{s.name}</strong></span>
              </button>
            );
          })}
        </div>
      </Sheet>
      <Sheet open={sheet === "end"} onClose={() => setSheet(null)} tone="center">
        <div className="dialog">
          <Illustration tone="orange"><Flag size={30} /></Illustration>
          <h3>¿Deseas finalizar el recorrido?</h3>
          <p>Llevas {km.toFixed(1)} km y {active.observationIds.length} avistamientos. Podrás guardarlo y publicarlo después.</p>
          <button className="btn btn--primary" onClick={() => { setSheet(null); replace({ name: "summary" }); }}>Finalizar</button>
          <button className="btn btn--ghost" onClick={() => setSheet(null)}>Seguir caminando</button>
        </div>
      </Sheet>
    </div>
  );
}

/** Reduce la foto a 720 px (suficiente para el modelo y liviana para la bitácora). */
function shrink(source: CanvasImageSource, w: number, h: number) {
  const scale = Math.min(1, 720 / Math.max(w, h));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(w * scale);
  canvas.height = Math.round(h * scale);
  canvas.getContext("2d")!.drawImage(source, 0, 0, canvas.width, canvas.height);
  return canvas;
}

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((ok, fail) => {
    const img = new Image();
    img.onload = () => ok(img);
    img.onerror = fail;
    img.src = src;
  });
}

export function CameraScreen() {
  const { state, back, replace, setCapture, notify } = useApp();
  const video = useRef<HTMLVideoElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const [live, setLive] = useState(false);
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState<"cargando" | "listo" | "error">("cargando");
  const trail = state.active ? getTrail(state.active.trailId) : null;
  // Fotos propias para probar la IA cuando no hay cámara (escritorio o permisos denegados).
  const samples = (trail ? trail.species.map(([id]) => getSpecies(id)) : allSpecies).filter((sp) => "file" in sp.img);
  const [sample, setSample] = useState(() => samples[Math.floor(Math.random() * samples.length)]);

  useEffect(() => {
    warmUp().then(() => setReady("listo"), () => setReady("error"));
    let stream: MediaStream | null = null;
    let cancelled = false;
    navigator.mediaDevices?.getUserMedia({ video: { facingMode: "environment", width: { ideal: 1280 } }, audio: false })
      .then((s) => {
        if (cancelled) return s.getTracks().forEach((t) => t.stop());
        stream = s;
        if (video.current) {
          video.current.srcObject = s;
          setLive(true);
        }
      })
      .catch(() => setLive(false));
    return () => {
      cancelled = true;
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const analyze = async (canvas: HTMLCanvasElement) => {
    setBusy(true);
    try {
      const month = new Date().getMonth() + 1;
      const r = await recognize(canvas, canvas.width, canvas.height, {
        trailSpecies: trail?.species.map(([id, freq]) => ({ id, freq })),
        month,
        seasonOf: (id) => allSpecies.find((sp) => sp.id === id)?.months,
      });
      setCapture({ photo: canvas.toDataURL("image/jpeg", 0.72), size: [canvas.width, canvas.height], candidates: r.candidates, box: r.box, ms: r.ms });
      replace({ name: "result" });
    } catch (e) {
      console.error(e);
      notify("No se pudo cargar el modelo de IA en este dispositivo");
      setBusy(false);
    }
  };

  const shoot = async () => {
    const v = video.current;
    if (live && v && v.videoWidth) return analyze(shrink(v, v.videoWidth, v.videoHeight));
    const img = await loadImage((sample.img as { file: string }).file);
    analyze(shrink(img, img.naturalWidth, img.naturalHeight));
  };

  const pick = async (f?: File) => {
    if (!f) return;
    const img = await loadImage(URL.createObjectURL(f));
    analyze(shrink(img, img.naturalWidth, img.naturalHeight));
  };

  return (
    <div className="camera">
      <video ref={video} className={`camera__video ${live ? "" : "is-hidden"}`} autoPlay playsInline muted />
      {!live && <Photo img={sample.img} className="camera__demo" />}
      <div className="camera__shade" />
      <header className="camera__top">
        <button className="round-btn round-btn--dark" onClick={back} aria-label="Cerrar"><X size={20} /></button>
        <span className="camera__mode"><BrainCircuit size={14} /> {ready === "cargando" ? "Cargando IA…" : ready === "error" ? "IA no disponible" : "IA en el teléfono"}</span>
        <span className="round-btn round-btn--dark"><HelpCircle size={19} /></span>
      </header>
      <div className={`scan ${busy ? "scan--busy" : ""}`}>
        <i /><i /><i /><i />
        {busy && <span className="scan__line" />}
      </div>
      <p className="camera__hint">
        {busy ? "Analizando en el dispositivo…" : live ? "Encuadra la especie y mantén el teléfono firme" : `Sin cámara: prueba con nuestra foto de ${sample.name} o elige una de tu galería`}
      </p>
      {trail && !busy && <p className="camera__ctx"><MapPin size={13} /> Prioriza las {trail.species.length} especies de {trail.name}</p>}
      <div className="camera__controls">
        <button className="camera__side" onClick={() => file.current?.click()} disabled={busy} aria-label="Elegir de la galería"><ImageIcon size={21} /></button>
        <button className="shutter" onClick={shoot} disabled={busy || ready === "cargando"} aria-label="Tomar foto"><span /></button>
        <button className="camera__side" onClick={() => setSample(samples[(samples.indexOf(sample) + 1) % samples.length])} disabled={busy || live} aria-label="Otra foto de ejemplo"><Sparkles size={20} /></button>
      </div>
      <input ref={file} type="file" accept="image/*" hidden onChange={(e) => pick(e.target.files?.[0])} />
    </div>
  );
}

export function Result() {
  const { capture, state, replace, push, back } = useApp();
  const chosen = 0;
  const [noOpen, setNoOpen] = useState(false);
  const [query, setQuery] = useState("");
  if (!capture) {
    return (
      <div className="screen screen--plain center-state">
        <Illustration><Camera size={30} /></Illustration>
        <h2>Sin fotografía</h2>
        <button className="btn btn--primary" onClick={() => replace({ name: "camera" })}>Abrir cámara</button>
      </div>
    );
  }
  const cand = capture.candidates[chosen];
  const s = getSpecies(cand.id);
  const trail = state.active ? getTrail(state.active.trailId) : null;
  const inTrail = trail?.species.find(([id]) => id === s.id);
  const level = cand.score >= 0.85 ? "Alta" : cand.score >= 0.6 ? "Media" : "Baja";

  return (
    <div className="screen screen--plain result has-cta">
      <header className="result__top">
        <button className="round-btn" onClick={back} aria-label="Cerrar"><X size={20} /></button>
        <strong>Resultado</strong>
        <span className="topbar__spacer" />
      </header>
      <div className="result__photo">
        {capture.photo ? (
          <span className="result__frame">
            <img src={capture.photo} alt="Tu fotografía" />
            {capture.box && cand.source === "detector" && (
              <span className="det-box" style={{ left: `${capture.box.x * 100}%`, top: `${capture.box.y * 100}%`, width: `${capture.box.w * 100}%`, height: `${capture.box.h * 100}%` }}>
                <b>{s.name}</b>
              </span>
            )}
          </span>
        ) : (
          <Photo img={s.img} className="result__img" />
        )}
        <span className="glass-pill glass-pill--dark"><ShieldCheck size={13} /> Analizado en tu teléfono{capture.ms ? ` · ${(capture.ms / 1000).toFixed(1).replace(".", ",")} s` : ""}</span>
      </div>
      <main className="pad">
        <div className="result__head">
          <p className="eyebrow">{chosen === 0 ? "Coincidencia más probable" : "Alternativa seleccionada"}
            {cand.source && <span className={`source-tag ${cand.source === "similitud" ? "source-tag--sim" : ""}`}>{cand.source === "detector" ? "Modelo entrenado" : "Similitud con fotos"}</span>}
          </p>
          <h1>{s.name}</h1>
          <em>{s.scientific}</em>
          <div className="confidence">
            <div className="bar"><span style={{ width: `${cand.score * 100}%` }} /></div>
            <strong>{Math.round(cand.score * 100)}%</strong><small>Confianza {level.toLowerCase()}</small>
          </div>
        </div>

        {trail ? (
          <div className={`context ${inTrail ? "" : "context--warn"}`}>
            {inTrail ? <Check size={18} /> : <AlertTriangle size={18} />}
            <span>
              <strong>{inTrail ? `Registrada en ${trail.name}` : `No registrada en ${trail.name}`}</strong>
              <small>{inTrail ? `Frecuencia en la ruta: ${inTrail[1].toLowerCase()}` : "Revisa los rasgos con cuidado antes de confirmar"}</small>
            </span>
          </div>
        ) : (
          <div className="context context--neutral"><MapPin size={18} /><span><strong>Sin recorrido activo</strong><small>Se comparó con todas las especies descargadas</small></span></div>
        )}

        {cand.source === "similitud" && (
          <p className="ai-note">Esta especie aún no está en el modelo entrenado. La sugerencia viene de comparar tu foto con las fotos de referencia del proyecto, así que revisa bien los rasgos antes de confirmar.</p>
        )}

        {s.sensitive && <div className="sensitive"><Lock size={18} /><p><strong>Especie sensible</strong>Se guardará con ubicación aproximada.</p></div>}

        <h3 className="mini-title">Verifica estos rasgos</h3>
        <ul className="checks">{s.features.map((f) => <li key={f}><Check size={14} />{f}</li>)}</ul>

        <h3 className="mini-title">Otras coincidencias</h3>
        <div className="list-card">
          {capture.candidates.map((c, i) => {
            const o = getSpecies(c.id);
            return (
              <button key={`${c.id}${i}`} className={`obs-row ${i === chosen ? "is-current" : ""}`} onClick={() => push({ name: "species", id: c.id })}>
                <Photo img={o.img} className="obs-row__photo" />
                <span><strong>{o.name}</strong><em>{o.scientific}</em></span>
                <b className="score">{Math.round(c.score * 100)}%</b>
              </button>
            );
          })}
        </div>
        <button className="link-btn" onClick={() => push({ name: "species", id: s.id })}>Ver ficha de {s.name} <ChevronRight size={15} /></button>
      </main>
      <div className="cta-bar cta-bar--stack">
        <p className="answer-q">¿Es {s.name}?</p>
        <div className="answer-row">
          <button className="btn btn--primary" onClick={() => replace({ name: "sighting", speciesId: s.id, answer: "si", aiSpeciesId: s.id })}><Check size={18} /> Sí</button>
          <button className="btn btn--ghost" onClick={() => setNoOpen(true)}><X size={18} /> No</button>
          <button className="btn btn--ghost" onClick={() => replace({ name: "sighting", speciesId: s.id, unsure: true, answer: "nose", aiSpeciesId: s.id })}><HelpCircle size={18} /> No sé</button>
        </div>
      </div>
      <Sheet open={noOpen} onClose={() => setNoOpen(false)} title="¿Qué crees que es?">
        <input className="answer-search" placeholder="Buscar por nombre común o científico" value={query} onChange={(e) => setQuery(e.target.value)} />
        <div className="list-card answer-list">
          {(query.trim()
            ? allSpecies.filter((o) => o.id !== s.id && `${o.name} ${o.scientific}`.toLowerCase().includes(query.trim().toLowerCase())).slice(0, 30)
            : capture.candidates.slice(1).map((c) => getSpecies(c.id))
          ).map((o) => (
            <button key={o.id} className="obs-row" onClick={() => replace({ name: "sighting", speciesId: o.id, answer: "no", aiSpeciesId: s.id })}>
              <Photo img={o.img} className="obs-row__photo" />
              <span><strong>{o.name}</strong><em>{o.scientific}</em></span>
              <ChevronRight size={16} className="muted" />
            </button>
          ))}
        </div>
        <button className="btn btn--ghost answer-none" onClick={() => replace({ name: "sighting", speciesId: s.id, answer: "no", aiSpeciesId: s.id, unsure: true })}>No es {s.name}, pero no sé qué es</button>
      </Sheet>
    </div>
  );
}

const behaviors = { Fauna: ["Alimentándose", "En vuelo", "Descansando", "Desplazándose"], Flora: ["En flor", "En fruto", "Sin flor"], Fungi: ["Joven", "Maduro"] };

export function Sighting({ speciesId, unsure, answer = "si", aiSpeciesId }: { speciesId: string; unsure?: boolean; answer?: Answer; aiSpeciesId?: string }) {
  const { state, update, capture, setCapture, reset, push, back, notify } = useApp();
  const s = getSpecies(speciesId);
  const active = state.active;
  const trailId = active?.trailId ?? trails.find((t) => state.downloads[t.parkId] && t.species.some(([id]) => id === speciesId))?.id ?? trails[0].id;
  const [count, setCount] = useState(1);
  const [behavior, setBehavior] = useState(behaviors[s.group][0]);
  const [notes, setNotes] = useState("");
  const [approx, setApprox] = useState(!!s.sensitive);
  const [shared, setShared] = useState(true);
  const score = capture?.candidates.find((c) => c.id === (aiSpeciesId ?? speciesId))?.score ?? 0.8;
  const status: Observation["status"] =
    answer === "si" ? "confirmada" : answer === "nose" ? "sin-confirmar" : aiSpeciesId && aiSpeciesId !== speciesId ? "corregida" : "descartada";
  const statusText = { confirmada: "Confirmada por ti", "sin-confirmar": "Por confirmar", corregida: "Corregida por ti", descartada: "Propuesta de la IA descartada", validada: "Validada" }[status];
  // Punto del avistamiento: GPS del momento o, si no responde, la última posición del recorrido.
  const [where, setWhere] = useState<{ lat: number; lon: number; accuracy?: number } | null>(
    active?.gps?.last ? { lat: active.gps.last[0], lon: active.gps.last[1] } : null,
  );
  useEffect(() => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => setWhere({ lat: pos.coords.latitude, lon: pos.coords.longitude, accuracy: pos.coords.accuracy }),
      () => undefined,
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 60_000 },
    );
  }, []);
  const km = active ? routeProgress(active).km : null;

  const save = () => {
    const id = uid();
    const obs: Observation = {
      id, speciesId, trailId, date: Date.now(), photo: capture?.photo, confidence: score, count, behavior, notes, approx: approx || !!s.sensitive, shared, status,
      answer, aiSpeciesId: aiSpeciesId ?? speciesId, aiCandidates: capture?.candidates.slice(0, 3).map((c) => ({ id: c.id, score: Math.round(c.score * 1000) / 1000 })),
      ...(where ? { lat: where.lat, lon: where.lon, accuracy: where.accuracy } : {}),
    };
    update((st) => ({
      ...st,
      observations: [...st.observations, obs],
      active: st.active ? { ...st.active, observationIds: [...st.active.observationIds, id] } : null,
    }));
    // Solo viaja el punto; la foto y las notas se quedan en el teléfono.
    void enviarAvistamiento(obs).then((envio) =>
      update((st) => ({ ...st, observations: st.observations.map((o) => (o.id === id ? { ...o, envio } : o)) })),
    );
    setCapture(null);
    notify("Avistamiento guardado en tu bitácora");
    if (active) reset({ name: "tracking" });
    else {
      reset({ name: "journal" });
      push({ name: "observation", id });
    }
  };

  return (
    <div className="screen screen--plain has-cta">
      <header className="result__top">
        <button className="round-btn" onClick={back} aria-label="Volver"><ArrowLeft size={20} /></button>
        <strong>Nuevo avistamiento</strong>
        <span className="topbar__spacer" />
      </header>
      <main className="pad">
        <div className="sighting-head">
          <Photo img={s.img} src={capture?.photo} className="sighting-head__photo" />
          <div>
            <span className={`chip ${status === "confirmada" || status === "corregida" ? "status--ok" : "status--warn"}`}>{statusText}</span>
            <strong>{s.name}</strong>
            <em>{s.scientific}</em>
          </div>
        </div>

        <div className="form-block">
          <span className="form-label">Cantidad de individuos</span>
          <div className="stepper">
            <button onClick={() => setCount(Math.max(1, count - 1))} aria-label="Menos"><Minus size={18} /></button>
            <strong>{count}</strong>
            <button onClick={() => setCount(count + 1)} aria-label="Más"><Plus size={18} /></button>
          </div>
        </div>
        <div className="form-block">
          <span className="form-label">Estado</span>
          <div className="chips">
            {behaviors[s.group].map((b) => (
              <button key={b} className={`chip chip--select ${behavior === b ? "is-on" : ""}`} onClick={() => setBehavior(b)}>{b}</button>
            ))}
          </div>
        </div>
        <label className="field">
          <span>Notas</span>
          <textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Qué estaba haciendo, cómo era el lugar…" />
        </label>
        <div className="toggle-card">
          <MapPin size={19} />
          <span>
            <strong>{getTrail(trailId).name}{km != null ? ` · km ${km.toFixed(1)}` : ""}</strong>
            <small>{s.sensitive ? "Especie sensible: ubicación siempre aproximada" : "Ubicación GPS guardada sin conexión"}</small>
          </span>
          <label className="switch">
            <input type="checkbox" checked={approx || !!s.sensitive} disabled={s.sensitive} onChange={(e) => setApprox(e.target.checked)} />
            <i /><small>Aprox.</small>
          </label>
        </div>
        <div className="toggle-card">
          <ShieldCheck size={19} />
          <span><strong>Compartir con ciencia</strong><small>Se enviará al recuperar conexión</small></span>
          <label className="switch">
            <input type="checkbox" checked={shared} onChange={(e) => setShared(e.target.checked)} />
            <i />
          </label>
        </div>
      </main>
      <div className="cta-bar">
        <button className="btn btn--primary" onClick={save}>Guardar en mi bitácora</button>
      </div>
    </div>
  );
}

export function Summary() {
  const { state, update, reset, push } = useApp();
  const active = state.active;
  const [frozen] = useState(() => (active ? routeProgress(active) : null));
  if (!active || !frozen) {
    return (
      <div className="screen screen--plain center-state">
        <Illustration><Flag size={30} /></Illustration>
        <h2>No hay recorrido para resumir</h2>
        <button className="btn btn--primary" onClick={() => reset({ name: "home" })}>Ir al inicio</button>
      </div>
    );
  }
  const trail = getTrail(active.trailId);
  const park = parks.find((p) => p.id === trail.parkId)!;
  const obs = state.observations.filter((o) => active.observationIds.includes(o.id));
  const speciesCount = new Set(obs.map((o) => o.speciesId)).size;

  const save = () => {
    update((s) => ({
      ...s,
      active: null,
      routes: [...s.routes, { id: uid(), trailId: trail.id, date: Date.now(), km: frozen.km, seconds: frozen.seconds, observationIds: active.observationIds, state: "local" }],
    }));
    reset({ name: "profile" });
    push({ name: "saved" });
  };

  return (
    <div className="screen screen--plain has-cta">
      <main className="pad summary">
        <div className="summary__hero">
          <Illustration><Flag size={30} /></Illustration>
          <p className="eyebrow">Recorrido finalizado</p>
          <h1>{trail.name}</h1>
          <p className="muted">{park.name}</p>
        </div>
        <div className="map-card"><TrailMap trail={trail} progress={frozen.progress} /></div>
        <div className="stat-row stat-row--4">
          <span><strong>{frozen.km.toFixed(1)}</strong><small>km</small></span>
          <span><strong>{formatClock(frozen.seconds).slice(0, 5)}</strong><small>horas</small></span>
          <span><strong>{obs.length}</strong><small>avistamientos</small></span>
          <span><strong>{speciesCount}</strong><small>especies</small></span>
        </div>
        {obs.length > 0 ? (
          <div className="list-card">
            {obs.map((o) => {
              const s = getSpecies(o.speciesId);
              return (
                <div key={o.id} className="obs-row">
                  <Photo img={s.img} src={o.photo} className="obs-row__photo" />
                  <span><strong>{s.name}</strong><small>{o.count} individuo{o.count > 1 ? "s" : ""} · {o.behavior}</small></span>
                  <Check size={16} className="green" />
                </div>
              );
            })}
          </div>
        ) : (
          <p className="empty-text">No registraste avistamientos en este recorrido.</p>
        )}
        <p className="hint"><ShieldCheck size={14} /> El recorrido queda guardado en tu teléfono. Podrás publicarlo cuando tengas señal.</p>
      </main>
      <div className="cta-bar cta-bar--stack">
        <button className="btn btn--primary" onClick={save}>Guardar recorrido</button>
        <button className="btn btn--ghost" onClick={() => { update((s) => ({ ...s, active: null })); reset({ name: "home" }); }}>Descartar</button>
      </div>
    </div>
  );
}
