import { useState } from "react";
import {
  AlertTriangle, BatteryMedium, Check, Clock, Droplets, EyeOff, Footprints, LocateFixed, Mountain, Navigation, Route as RouteIcon, Ruler, Search, SignalZero, Timer, Trees,
} from "lucide-react";
import { formatDuration, getPark, getSpecies, getTrail, months, species as allSpecies, trails, type Group } from "../data";
import { useApp } from "../store";
import { FreqTag, Illustration, Photo, SectionHead, Segmented, Sheet, TopBar, TrailMap } from "../ui";

const groupOptions = ["Todas", "Fauna", "Flora", "Fungi"] as const;

function distanceKm([lat1, lon1]: [number, number], [lat2, lon2]: [number, number]) {
  const r = (d: number) => (d * Math.PI) / 180;
  const a = Math.sin(r(lat2 - lat1) / 2) ** 2 + Math.cos(r(lat1)) * Math.cos(r(lat2)) * Math.sin(r(lon2 - lon1) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(a));
}

export function TrailScreen({ id }: { id: string }) {
  const { state, update, push } = useApp();
  const trail = getTrail(id);
  const park = getPark(trail.parkId);
  const [group, setGroup] = useState<(typeof groupOptions)[number]>("Todas");
  const [step, setStep] = useState<null | "intro" | "locating" | "outside">(null);
  const seen = new Set(state.observations.map((o) => o.speciesId));
  const list = trail.species.filter(([sid]) => group === "Todas" || getSpecies(sid).group === group);
  const active = state.active;

  const begin = (demo: boolean) => {
    update((s) => ({ ...s, active: { trailId: id, startedAt: Date.now(), demo, observationIds: [] } }));
    setStep(null);
    push({ name: "tracking" });
  };
  const locate = () => {
    setStep("locating");
    if (!navigator.geolocation) return setStep("outside");
    navigator.geolocation.getCurrentPosition(
      (pos) => (distanceKm([pos.coords.latitude, pos.coords.longitude], park.center) < 60 ? begin(false) : setStep("outside")),
      () => setStep("outside"),
      { timeout: 6000, maximumAge: 60_000 },
    );
  };

  return (
    <div className="screen has-tabs has-cta">
      <section className="cover">
        <Photo img={trail.img} className="cover__photo" />
        <div className="shade" />
        <TopBar over />
        <div className="cover__copy">
          <span className="glass-pill glass-pill--static"><Check size={13} /> Sendero disponible sin señal</span>
          <p>{park.name}</p>
          <h1>{trail.name}</h1>
        </div>
      </section>
      <main className="pad">
        <div className="stat-row stat-row--4">
          <span><RouteIcon size={17} /><strong>{trail.km.toLocaleString("es-CL")} km</strong><small>Distancia</small></span>
          <span><Timer size={17} /><strong>{formatDuration(trail.hours)}</strong><small>Duración</small></span>
          <span><Mountain size={17} /><strong>{trail.difficulty}</strong><small>Dificultad</small></span>
          <span><Footprints size={17} /><strong>{trail.climb == null ? "s/d" : `${trail.climb} m`}</strong><small>Desnivel</small></span>
        </div>

        <div className="map-card">
          <TrailMap trail={trail} labels />
          <span className="map-card__tag"><SignalZero size={13} /> Mapa offline</span>
        </div>

        <p className="body-text">{trail.description}</p>
        <div className="chips">{trail.habitats.map((h) => <span key={h} className="chip"><Trees size={13} />{h}</span>)}</div>

        <SectionHead eyebrow="Qué puedes encontrar" title={`${trail.species.length} especies en esta ruta`} action="Guía completa" onAction={() => push({ name: "guide", trailId: id })} />
        <Segmented options={groupOptions} value={group} onChange={setGroup} />
        <div className="species-grid">
          {list.map(([sid, freq]) => {
            const s = getSpecies(sid);
            return (
              <button key={sid} className="species-card" onClick={() => push({ name: "species", id: sid, trailId: id })}>
                <Photo img={s.img} className="species-card__photo">
                  <FreqTag freq={freq} />
                  {seen.has(sid) && <span className="seen"><Check size={11} /></span>}
                </Photo>
                <span><strong>{s.name}</strong><em>{s.scientific}</em></span>
              </button>
            );
          })}
        </div>
        {list.length === 0 && <p className="empty-text">No hay especies de este grupo registradas en la ruta.</p>}

        <div className="safety">
          <div className="safety__head"><AlertTriangle size={18} /><strong>Antes de comenzar</strong></div>
          <ul>
            <li><SignalZero size={15} /> No hay señal en la mayor parte del sendero</li>
            <li><BatteryMedium size={15} /> Sal con más de 60% de batería</li>
            <li><Clock size={15} /> Avisa en guardería tu hora estimada de regreso</li>
            <li><Droplets size={15} /> Lleva agua y capa impermeable</li>
          </ul>
        </div>
      </main>

      <div className="cta-bar">
        {active && active.trailId === id ? (
          <button className="btn btn--accent" onClick={() => push({ name: "tracking" })}><Navigation size={18} /> Volver al recorrido</button>
        ) : active ? (
          <button className="btn btn--primary" disabled>Ya tienes un recorrido en curso</button>
        ) : (
          <button className="btn btn--primary" onClick={() => setStep("intro")}><Navigation size={18} /> Comenzar recorrido</button>
        )}
      </div>

      <Sheet open={step === "intro" || step === "locating"} onClose={() => setStep(null)} tone="center">
        <div className="dialog">
          <Illustration><LocateFixed size={30} /></Illustration>
          <h3>Comenzar {trail.name}</h3>
          <p>Trail Scanner registrará tu recorrido con el GPS y asociará tus fotos al sendero. Funciona sin señal y tu información es anónima.</p>
          <button className="btn btn--primary" onClick={locate} disabled={step === "locating"}>
            {step === "locating" ? <><span className="loader loader--light" /> Buscando GPS…</> : "Aceptar"}
          </button>
        </div>
      </Sheet>
      <Sheet open={step === "outside"} onClose={() => setStep(null)} tone="center">
        <div className="dialog">
          <Illustration tone="orange"><AlertTriangle size={30} /></Illustration>
          <h3>No estás dentro del parque</h3>
          <p>Tu ubicación está fuera de un área protegida del proyecto Trail Scanner. Puedes probar el recorrido con una simulación del GPS.</p>
          <button className="btn btn--primary" onClick={() => begin(true)}>Simular recorrido</button>
          <button className="btn btn--ghost" onClick={() => setStep(null)}>Cancelar</button>
        </div>
      </Sheet>
    </div>
  );
}

export function Guide({ trailId, group: initialGroup }: { trailId?: string; group?: Group }) {
  const { state, push } = useApp();
  const trail = trailId ? getTrail(trailId) : null;
  const [group, setGroup] = useState<(typeof groupOptions)[number]>(initialGroup ?? "Todas");
  const [query, setQuery] = useState("");
  const seen = new Set(state.observations.map((o) => o.speciesId));
  const base = trail ? trail.species.map(([id, freq]) => ({ s: getSpecies(id), freq })) : allSpecies.map((s) => ({ s, freq: null }));
  const list = base.filter(({ s }) => (group === "Todas" || s.group === group) && s.name.toLowerCase().includes(query.trim().toLowerCase()));
  const seenCount = base.filter(({ s }) => seen.has(s.id)).length;

  return (
    <div className="screen has-tabs">
      <TopBar title={trail ? `Guía · ${trail.name}` : "Guía de especies"} sub="Disponible sin señal" />
      <main className="pad">
        <div className="progress-card">
          <div><strong>{seenCount} de {base.length}</strong><small>especies observadas por ti</small></div>
          <div className="bar"><span style={{ width: `${(seenCount / base.length) * 100}%` }} /></div>
        </div>
        <label className="search"><Search size={18} /><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar en la guía" /></label>
        <Segmented options={groupOptions} value={group} onChange={setGroup} />
        <div className="species-grid">
          {list.map(({ s, freq }) => (
            <button key={s.id} className="species-card" onClick={() => push({ name: "species", id: s.id, trailId })}>
              <Photo img={s.img} className="species-card__photo">
                {freq && <FreqTag freq={freq} />}
                {seen.has(s.id) && <span className="seen"><Check size={11} /></span>}
              </Photo>
              <span><strong>{s.name}</strong><em>{s.scientific}</em></span>
            </button>
          ))}
        </div>
        {list.length === 0 && <p className="empty-text">Sin resultados en esta guía.</p>}
      </main>
    </div>
  );
}

export function SpeciesScreen({ id, trailId }: { id: string; trailId?: string }) {
  const { state, push } = useApp();
  const s = getSpecies(id);
  const count = state.observations.filter((o) => o.speciesId === id).length;
  const foundIn = trails.filter((t) => t.species.some(([sid]) => sid === id));
  const thisMonth = new Date().getMonth() + 1;

  return (
    <div className="screen has-tabs has-cta">
      <section className="cover cover--tall">
        <Photo img={s.img} className="cover__photo" label={s.name} />
        <div className="shade shade--soft" />
        <TopBar over />
      </section>
      <main className="pad species-body">
        <div className="species-title">
          <div className="chips">
            <span className="chip chip--solid">{s.group} · {s.kind}</span>
            <span className={`chip status status--${s.tone}`}>{s.status}</span>
          </div>
          <h1>{s.name}</h1>
          <em>{s.scientific}</em>
          {"credit" in s.img && s.img.credit && <p className="photo-credit">Foto: {s.img.credit}</p>}
          {count > 0 && <p className="seen-line"><Check size={14} /> La has observado {count} {count === 1 ? "vez" : "veces"}</p>}
        </div>

        {s.sensitive && (
          <div className="sensitive">
            <EyeOff size={19} />
            <p><strong>Especie sensible</strong>Sus avistamientos se guardan con ubicación aproximada para protegerla. No la sigas ni la alimentes.</p>
          </div>
        )}

        <p className="body-text">{s.summary}</p>

        {s.features.length > 0 && (
          <>
            <SectionHead title="Cómo reconocerla" />
            <ul className="features">
              {s.features.map((f, i) => <li key={f}><span>{i + 1}</span>{f}</li>)}
            </ul>
          </>
        )}

        {(s.habitat || s.size) && (
          <div className="facts">
            <div><Trees size={17} /><small>Hábitat</small><strong>{s.habitat || "Por completar"}</strong></div>
            <div><Ruler size={17} /><small>Tamaño</small><strong>{s.size || "Por completar"}</strong></div>
          </div>
        )}

        <SectionHead title="Cuándo observarla" />
        <div className="months">
          {months.map((m, i) => (
            <span key={i} className={`${s.months.includes(i + 1) ? "on" : ""} ${thisMonth === i + 1 ? "now" : ""}`}>{m}</span>
          ))}
        </div>

        <SectionHead title="Dónde encontrarla" />
        <div className="list-card">
          {foundIn.map((t) => {
            const freq = t.species.find(([sid]) => sid === id)![1];
            return (
              <button key={t.id} className={`obs-row ${t.id === trailId ? "is-current" : ""}`} onClick={() => push({ name: "trail", id: t.id })}>
                <Photo img={t.img} className="obs-row__photo" />
                <span><strong>{t.name}</strong><small>{getPark(t.parkId).name}</small></span>
                <FreqTag freq={freq} />
              </button>
            );
          })}
        </div>

        {s.similar.length > 0 && (
          <>
            <SectionHead title="Puede confundirse con" />
            <div className="hscroll">
              {s.similar.map((sid) => {
                const o = getSpecies(sid);
                return (
                  <button key={sid} className="mini-species" onClick={() => push({ name: "species", id: sid })}>
                    <Photo img={o.img} className="mini-species__photo" />
                    <strong>{o.name}</strong>
                    <small className="muted">{o.kind}</small>
                  </button>
                );
              })}
            </div>
          </>
        )}
      </main>
      <div className="cta-bar">
        <button className="btn btn--primary" onClick={() => push({ name: "camera" })}>Registrar avistamiento</button>
      </div>
    </div>
  );
}
