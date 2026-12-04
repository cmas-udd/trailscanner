import { useMemo, useState } from "react";
import {
  BadgeCheck, Bird, BrainCircuit, Camera, Check, ChevronRight, CloudSun, Download, Flower2, Footprints, Globe,
  HardDrive, KeyRound, Layers, Lock, Map as MapIcon, MapPin, Mountain, Navigation, Route as RouteIcon, Search, ShieldCheck, Sprout, Timer, Trash2, Trees,
} from "lucide-react";
import { formatDuration, getSpecies, getTrail, parks, parkTrails, species, trails, type Park, type Trail } from "../data";
import { formatDate, routeProgress, useApp } from "../store";
import { ConnectionPill, FreqTag, Illustration, Photo, SectionHead, Segmented, Sheet, TopBar } from "../ui";
import { Logo } from "./Start";
import { InstallBanner } from "../install";

export function DownloadState({ park, compact = false }: { park: Park; compact?: boolean }) {
  const { state, progress } = useApp();
  const p = progress[park.id];
  if (p != null) return <span className="dl dl--busy" style={{ ["--p" as string]: `${Math.round(p * 100)}%` }}>{Math.round(p * 100)}%</span>;
  if (state.downloads[park.id]) return <span className="dl dl--done"><Check size={compact ? 13 : 15} /></span>;
  if (park.kind === "privado" && !state.unlocked.includes(park.id)) return <span className="dl dl--lock"><Lock size={compact ? 13 : 14} /></span>;
  return <span className="dl"><Download size={compact ? 13 : 15} /></span>;
}

function ParkCard({ park }: { park: Park }) {
  const { push } = useApp();
  return (
    <button className="park-card" onClick={() => push({ name: "park", id: park.id })}>
      <Photo img={park.img} className="park-card__photo" />
      <div className="park-card__body">
        <span className={`kind kind--${park.kind}`}>{park.kind === "protegido" ? "Área protegida" : "Recinto privado"}</span>
        <strong>{park.name}</strong>
        <small>{parkTrails(park.id).length} senderos · {park.speciesCount} especies · {park.sizeMb} MB</small>
      </div>
      <DownloadState park={park} />
    </button>
  );
}

export function TrailRow({ trail, onClick }: { trail: Trail; onClick: () => void }) {
  return (
    <button className="trail-row" onClick={onClick}>
      <Photo img={trail.img} className="trail-row__photo" />
      <div>
        <strong>{trail.name}</strong>
        <span className="meta">
          <span><RouteIcon size={13} />{trail.km.toLocaleString("es-CL")} km</span>
          <span><Timer size={13} />{formatDuration(trail.hours)}</span>
        </span>
        <span className={`diff diff--${trail.difficulty.toLowerCase()}`}>{trail.difficulty}</span>
      </div>
      <ChevronRight size={18} className="muted" />
    </button>
  );
}

export function Home() {
  const { state, push } = useApp();
  const ready = parks.filter((p) => state.downloads[p.id]);
  const featured = ready.length ? parkTrails(ready[0].id)[0] : null;
  const seenIds = new Set(state.observations.map((o) => o.speciesId));
  const recent = [...state.observations].sort((a, b) => b.date - a.date).slice(0, 3);
  const hour = new Date().getHours();
  const greet = hour < 12 ? "Buenos días" : hour < 20 ? "Buenas tardes" : "Buenas noches";
  const active = state.active;
  return (
    <div className="screen has-tabs">
      <header className="home-head">
        <Logo />
        <ConnectionPill />
      </header>
      <main className="pad">
        <section className="greet">
          <div>
            <p className="eyebrow">Guía de campo offline</p>
            <h1>{state.userName ? `${greet}, ${state.userName}` : greet}</h1>
          </div>
          <span className="weather"><CloudSun size={18} /> 8°</span>
        </section>

        <InstallBanner />

        {active && (
          <button className="active-banner" onClick={() => push({ name: "tracking" })}>
            <span className="pulse-dot" />
            <span><small>Recorrido en curso</small><strong>{getTrail(active.trailId).name} · {routeProgress(active).km.toFixed(1)} km</strong></span>
            <Navigation size={18} />
          </button>
        )}

        {featured ? (
          <button className="hero-card" onClick={() => push({ name: "trail", id: featured.id })}>
            <Photo img={featured.img} className="hero-card__photo" />
            <div className="shade" />
            <span className="glass-pill"><Check size={13} /> Disponible sin señal</span>
            <div className="hero-card__copy">
              <p>{ready[0].name}</p>
              <h2>{featured.name}</h2>
              <span className="meta meta--light">
                <span><RouteIcon size={14} />{featured.km.toLocaleString("es-CL")} km</span>
                <span><Timer size={14} />{formatDuration(featured.hours)}</span>
                <span><Mountain size={14} />{featured.difficulty}</span>
              </span>
            </div>
          </button>
        ) : (
          <div className="empty-card">
            <Illustration><Download size={30} /></Illustration>
            <strong>Aún no tienes guías descargadas</strong>
            <p>Descarga un parque con conexión antes de salir. Después todo funciona sin señal.</p>
            <button className="btn btn--primary btn--sm" onClick={() => push({ name: "explore" })}>Explorar parques</button>
          </div>
        )}

        <section className="quick">
          <button onClick={() => push({ name: "camera" })}><span className="qi qi--lime"><Camera size={20} /></span><strong>Identificar</strong><small>IA sin conexión</small></button>
          <button onClick={() => push({ name: "downloads" })}><span className="qi qi--green"><HardDrive size={20} /></span><strong>Mis guías</strong><small>{ready.length} descargada{ready.length === 1 ? "" : "s"}</small></button>
          <button onClick={() => push({ name: "explore", view: "Mapa" })}><span className="qi qi--sand"><MapIcon size={20} /></span><strong>Mapa</strong><small>Parques y recintos</small></button>
        </section>

        {featured && (
          <section className="block">
            <SectionHead eyebrow="Guía del sendero" title={`Especies en ${featured.name}`} action="Ver guía" onAction={() => push({ name: "guide", trailId: featured.id })} />
            <div className="hscroll">
              {featured.species.slice(0, 8).map(([id, freq]) => {
                const s = getSpecies(id);
                return (
                  <button key={id} className="mini-species" onClick={() => push({ name: "species", id, trailId: featured.id })}>
                    <Photo img={s.img} className="mini-species__photo">{seenIds.has(id) && <span className="seen"><Check size={11} /></span>}</Photo>
                    <strong>{s.name}</strong>
                    <FreqTag freq={freq} />
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {recent.length > 0 && (
          <section className="block">
            <SectionHead eyebrow="Tu bitácora" title="Últimos avistamientos" action="Ver todo" onAction={() => push({ name: "journal" })} />
            <div className="list-card">
              {recent.map((o) => {
                const s = getSpecies(o.speciesId);
                return (
                  <button key={o.id} className="obs-row" onClick={() => push({ name: "observation", id: o.id })}>
                    <Photo img={s.img} src={o.photo} className="obs-row__photo" />
                    <span><strong>{s.name}</strong><small><MapPin size={12} />{getTrail(o.trailId).name} · {formatDate(o.date)}</small></span>
                    <ChevronRight size={17} className="muted" />
                  </button>
                );
              })}
            </div>
          </section>
        )}

        <section className="ready-card">
          <div className="ready-card__head"><ShieldCheck size={20} /><strong>Listo para terreno sin señal</strong></div>
          <ul>
            <li><Check size={14} /> Mapas y senderos de {ready.length} parque{ready.length === 1 ? "" : "s"}</li>
            <li><Check size={14} /> {species.length} fichas de especies con fotos</li>
            <li><Check size={14} /> Modelo de reconocimiento en el dispositivo</li>
          </ul>
        </section>
      </main>
    </div>
  );
}

function RegionMap({ filter, onPick }: { filter: string; onPick: (p: Park) => void }) {
  const { state } = useApp();
  const visible = parks.filter((p) => filter === "Todos" || (filter === "Protegidos" ? p.kind === "protegido" : p.kind === "privado"));
  return (
    <div className="region-map">
      <svg viewBox="0 0 360 440" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <rect width="360" height="440" fill="#c8dbd9" />
        <path d="M70 0 L360 0 L360 440 L150 440 C 130 400, 160 370, 120 340 S 90 280, 110 240 S 60 190, 80 150 S 40 90, 70 40 Z" fill="#e7e9dd" />
        <path d="M70 0 C 100 40, 80 90, 110 130 S 100 200, 130 230 L 105 240 C 90 200, 60 190, 80 150 S 40 90, 70 40 Z" fill="#f5f7f4" />
        <g fill="none" stroke="#d3d9c8" strokeWidth="1.2">
          <path d="M140 40 C 200 70, 260 50, 340 80" /><path d="M150 90 C 210 120, 270 100, 350 130" />
          <path d="M160 190 C 220 210, 280 200, 350 230" /><path d="M170 300 C 230 320, 290 300, 350 330" />
        </g>
        <path d="M170 150 C 190 140, 215 150, 205 168 S 170 175, 170 150 Z" fill="#a9cdd3" />
        <path d="M120 120 C 135 112, 150 125, 140 140 S 112 135, 120 120 Z" fill="#a9cdd3" />
        <path d="M220 230 C 260 220, 300 240, 290 262 S 230 262, 220 230 Z" fill="#a9cdd3" />
        <path d="M120 80 C 170 70, 200 110, 190 150 S 130 170, 115 140 S 100 90, 120 80 Z" fill="#5aa741" opacity=".22" stroke="#3f8f2f" strokeWidth="1.5" strokeDasharray="4 3" />
        <path d="M50 190 C 80 180, 110 220, 100 260 S 60 280, 45 250 Z" fill="#5aa741" opacity=".22" stroke="#3f8f2f" strokeWidth="1.5" strokeDasharray="4 3" />
        <path d="M200 270 C 240 260, 260 300, 240 320 S 190 320, 200 270 Z" fill="#e04a07" opacity=".2" stroke="#e04a07" strokeWidth="1.5" strokeDasharray="4 3" />
        <text x="268" y="372" className="map-town">Puerto Natales</text>
        <circle cx="262" cy="368" r="3" fill="#5f6b65" />
      </svg>
      {visible.map((p) => (
        <button key={p.id} className={`map-pin map-pin--${p.kind}`} style={{ left: `${p.mapPos[0]}%`, top: `${p.mapPos[1]}%` }} onClick={() => onPick(p)}>
          <span className="map-pin__dot">{state.downloads[p.id] ? <Check size={13} /> : p.kind === "privado" ? <Lock size={12} /> : <Trees size={13} />}</span>
          <span className="map-pin__label">{p.name.replace("Parque Nacional ", "PN ")}</span>
        </button>
      ))}
    </div>
  );
}

export function Explore({ view: initial = "Lista" }: { view?: "Lista" | "Mapa" }) {
  const { push } = useApp();
  const [view, setView] = useState<"Lista" | "Mapa">(initial);
  const [query, setQuery] = useState("");
  const [layer, setLayer] = useState("Todos");
  const [picked, setPicked] = useState<Park | null>(null);
  const q = query.trim().toLowerCase();
  const results = useMemo(() => {
    if (!q) return null;
    return {
      parks: parks.filter((p) => p.name.toLowerCase().includes(q)),
      trails: trails.filter((t) => t.name.toLowerCase().includes(q)),
      species: species.filter((s) => s.name.toLowerCase().includes(q) || s.scientific.toLowerCase().includes(q)),
    };
  }, [q]);
  const groups = [
    { id: "Fauna" as const, icon: Bird, count: species.filter((s) => s.group === "Fauna").length },
    { id: "Flora" as const, icon: Flower2, count: species.filter((s) => s.group === "Flora").length },
    { id: "Fungi" as const, icon: Sprout, count: species.filter((s) => s.group === "Fungi").length },
  ];

  return (
    <div className={`screen has-tabs ${view === "Mapa" ? "screen--map" : ""}`}>
      <TopBar title="Explorar" sub="Parques, senderos y especies" />
      <div className="pad explore-tools">
        <label className="search"><Search size={18} /><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar parque, sendero o especie" /></label>
        {!results && <Segmented options={["Lista", "Mapa"] as const} value={view} onChange={setView} />}
      </div>

      {results ? (
        <main className="pad">
          {results.parks.map((p) => <ParkCard key={p.id} park={p} />)}
          {results.trails.length > 0 && <SectionHead title="Senderos" />}
          <div className="list-card">{results.trails.map((t) => <TrailRow key={t.id} trail={t} onClick={() => push({ name: "trail", id: t.id })} />)}</div>
          {results.species.length > 0 && <SectionHead title="Especies" />}
          <div className="list-card">
            {results.species.map((s) => (
              <button key={s.id} className="obs-row" onClick={() => push({ name: "species", id: s.id })}>
                <Photo img={s.img} className="obs-row__photo" />
                <span><strong>{s.name}</strong><em>{s.scientific}</em></span>
                <ChevronRight size={17} className="muted" />
              </button>
            ))}
          </div>
          {!results.parks.length && !results.trails.length && !results.species.length && (
            <p className="empty-text">No encontramos resultados para “{query}” en tus guías.</p>
          )}
        </main>
      ) : view === "Lista" ? (
        <main className="pad">
          <SectionHead eyebrow="Asociados a Trail Scanner" title="Áreas protegidas" />
          {parks.filter((p) => p.kind === "protegido").map((p) => <ParkCard key={p.id} park={p} />)}
          <SectionHead eyebrow="Requieren código" title="Recintos privados" />
          {parks.filter((p) => p.kind === "privado").map((p) => <ParkCard key={p.id} park={p} />)}
          <SectionHead eyebrow="Catálogo completo" title="Guías de especies" />
          <div className="group-cards">
            {groups.map(({ id, icon: Icon, count }) => (
              <button key={id} onClick={() => push({ name: "guide", group: id })}>
                <span className="qi qi--green"><Icon size={20} /></span>
                <strong>{id}</strong>
                <small>{count} especies</small>
              </button>
            ))}
          </div>
        </main>
      ) : (
        <main className="map-wrap">
          <RegionMap filter={layer} onPick={setPicked} />
          <div className="map-layers">
            <Layers size={16} />
            {["Todos", "Protegidos", "Privados"].map((l) => (
              <button key={l} className={layer === l ? "is-on" : ""} onClick={() => setLayer(l)}>{l}</button>
            ))}
          </div>
          <div className="map-legend">
            <span><i className="lg lg--green" /> Área protegida</span>
            <span><i className="lg lg--orange" /> Recinto privado</span>
          </div>
        </main>
      )}

      <Sheet open={!!picked} onClose={() => setPicked(null)} title={picked?.name}>
        {picked && (
          <div className="park-sheet">
            <Photo img={picked.img} className="park-sheet__photo" />
            <p>{picked.description}</p>
            <div className="chips">{picked.activities.map((a) => <span key={a} className="chip">{a}</span>)}</div>
            <button className="btn btn--primary" onClick={() => { setPicked(null); push({ name: "park", id: picked.id }); }}>
              {picked.kind === "privado" ? "Más información" : "Ver parque"}
            </button>
          </div>
        )}
      </Sheet>
    </div>
  );
}

export function ParkScreen({ id }: { id: string }) {
  const { state, update, push, progress, download, notify } = useApp();
  const park = parks.find((p) => p.id === id)!;
  const list = parkTrails(id);
  const downloaded = !!state.downloads[id];
  const busy = progress[id];
  const locked = park.kind === "privado" && !state.unlocked.includes(id);
  const [codeOpen, setCodeOpen] = useState(false);
  const [needOpen, setNeedOpen] = useState(false);
  const [webOpen, setWebOpen] = useState(false);
  const [code, setCode] = useState("");
  const [error, setError] = useState(false);

  const submitCode = () => {
    if (code.trim().toUpperCase() === park.code) {
      update((s) => ({ ...s, unlocked: [...s.unlocked, id] }));
      setCodeOpen(false);
      notify("Código válido. Ya puedes descargar la guía.");
    } else setError(true);
  };

  return (
    <div className="screen has-tabs">
      <section className="cover">
        <Photo img={park.img} className="cover__photo" />
        <div className="shade" />
        <TopBar over />
        <div className="cover__copy">
          <span className={`kind kind--${park.kind} kind--glass`}>{park.kind === "protegido" ? "Área protegida" : "Recinto privado"}</span>
          <h1>{park.name}</h1>
          <p><MapPin size={14} /> Región de {park.region}</p>
        </div>
      </section>
      <main className="pad">
        <div className="stat-row">
          <span><strong>{list.length}</strong><small>Senderos</small></span>
          <span><strong>{park.speciesCount}</strong><small>Especies</small></span>
          <span><strong>{park.sizeMb} MB</strong><small>Guía offline</small></span>
        </div>

        <div className={`offline-card ${downloaded ? "offline-card--ok" : ""}`}>
          {downloaded ? (
            <>
              <div className="offline-card__head"><BadgeCheck size={22} /><span><strong>Guía descargada</strong><small>Funciona sin señal · versión 2025.03</small></span></div>
              <button className="btn btn--ghost btn--sm" onClick={() => push({ name: "downloads" })}>Administrar</button>
            </>
          ) : busy != null ? (
            <>
              <div className="offline-card__head"><Download size={20} /><span><strong>Descargando guía…</strong><small>{Math.round(busy * park.sizeMb)} de {park.sizeMb} MB</small></span></div>
              <div className="bar"><span style={{ width: `${busy * 100}%` }} /></div>
            </>
          ) : locked ? (
            <>
              <div className="offline-card__head"><KeyRound size={20} /><span><strong>Acceso con código</strong><small>Se entrega al reservar tu visita</small></span></div>
              <button className="btn btn--accent" onClick={() => setCodeOpen(true)}>Ingresar código</button>
            </>
          ) : (
            <>
              <div className="offline-card__head"><Download size={20} /><span><strong>Descarga antes de salir</strong><small>Mapas, {list.length} senderos, {park.speciesCount} especies y modelo de IA</small></span></div>
              <button className="btn btn--primary" onClick={() => download(id)}>Descargar guía · {park.sizeMb} MB</button>
            </>
          )}
        </div>

        <p className="body-text">{park.description}</p>
        <div className="chips">{park.activities.map((a) => <span key={a} className="chip"><Footprints size={13} />{a}</span>)}</div>

        <SectionHead eyebrow={downloaded ? "Disponibles offline" : "Requieren la guía"} title="Senderos" />
        <div className="list-card">
          {list.map((t) => (
            <TrailRow key={t.id} trail={t} onClick={() => (downloaded ? push({ name: "trail", id: t.id }) : setNeedOpen(true))} />
          ))}
        </div>
        {park.kind === "privado" && (
          <button className="btn btn--ghost" onClick={() => setWebOpen(true)}><Globe size={17} /> Sitio web del recinto</button>
        )}
      </main>

      <Sheet open={codeOpen} onClose={() => setCodeOpen(false)} title="Ingresar a recinto privado">
        <p className="sheet-text">Ingresa el código que recibiste al reservar en {park.name}.</p>
        <label className="field">
          <span>Código de acceso</span>
          <input autoFocus value={code} onChange={(e) => { setCode(e.target.value); setError(false); }} placeholder="Ej: ABC123" className={error ? "has-error" : ""} />
        </label>
        {error && <p className="error-text">El código no es válido.</p>}
        <p className="hint">Código de prueba del prototipo: <b>{park.code}</b></p>
        <button className="btn btn--primary" onClick={submitCode}>Validar código</button>
      </Sheet>
      <Sheet open={needOpen} onClose={() => setNeedOpen(false)} tone="center">
        <div className="dialog">
          <Illustration tone="orange"><Download size={30} /></Illustration>
          <h3>Primero descarga la guía</h3>
          <p>Los senderos se abren sin señal solo cuando la guía del parque está en tu teléfono.</p>
          <button className="btn btn--primary" onClick={() => setNeedOpen(false)}>Entendido</button>
        </div>
      </Sheet>
      <Sheet open={webOpen} onClose={() => setWebOpen(false)} tone="center">
        <div className="dialog">
          <Illustration><Globe size={30} /></Illustration>
          <h3>Requiere conexión</h3>
          <p>El sitio web del recinto se abrirá cuando tengas señal. La guía offline sigue disponible.</p>
          <button className="btn btn--primary" onClick={() => setWebOpen(false)}>Aceptar</button>
        </div>
      </Sheet>
    </div>
  );
}

export function Downloads() {
  const { state, update, push, progress, download, notify } = useApp();
  const [confirm, setConfirm] = useState<Park | null>(null);
  const used = parks.filter((p) => state.downloads[p.id]).reduce((n, p) => n + p.sizeMb, 0) + 38;
  const none = !parks.some((p) => state.downloads[p.id]);
  return (
    <div className="screen has-tabs">
      <TopBar title="Mis guías offline" />
      <main className="pad">
        <div className="storage">
          <div><strong>{used} MB</strong><small>usados por Trail Scanner en este teléfono</small></div>
          <div className="bar bar--multi"><span style={{ width: `${Math.min(100, (used / 1200) * 100)}%` }} /></div>
          <small className="muted">Recomendado: 1,2 GB libres para fotos de terreno</small>
        </div>

        {none && (
          <div className="empty-card">
            <Illustration tone="orange"><HardDrive size={30} /></Illustration>
            <strong>No existen guías descargadas</strong>
            <p>Sin una guía no podrás ver mapas ni especies dentro del parque.</p>
            <button className="btn btn--primary btn--sm" onClick={() => push({ name: "explore" })}>Buscar parques</button>
          </div>
        )}

        <div className="list-card">
          {parks.map((p) => {
            const done = state.downloads[p.id];
            const busy = progress[p.id] != null;
            const locked = p.kind === "privado" && !state.unlocked.includes(p.id);
            return (
              <div key={p.id} className="dl-row">
                <Photo img={p.img} className="dl-row__photo" />
                <button className="dl-row__main" onClick={() => push({ name: "park", id: p.id })}>
                  <strong>{p.name}</strong>
                  <small>{done ? `Descargada · ${p.sizeMb} MB` : busy ? "Descargando…" : locked ? "Requiere código" : `${p.sizeMb} MB`}</small>
                </button>
                {done ? (
                  <button className="round-btn round-btn--soft" aria-label="Eliminar" onClick={() => setConfirm(p)}><Trash2 size={17} /></button>
                ) : busy ? (
                  <DownloadState park={p} />
                ) : locked ? (
                  <button className="round-btn round-btn--soft" onClick={() => push({ name: "park", id: p.id })}><Lock size={16} /></button>
                ) : (
                  <button className="round-btn round-btn--green" aria-label="Descargar" onClick={() => download(p.id)}><Download size={17} /></button>
                )}
              </div>
            );
          })}
        </div>

        <SectionHead eyebrow="Incluido en la app" title="Reconocimiento en el dispositivo" />
        <div className="model-card">
          <span className="qi qi--lime"><BrainCircuit size={20} /></span>
          <div><strong>Modelo Patagonia · v0.3</strong><small>38 MB · Flora, fauna y fungi · sin conexión</small></div>
          <span className="ok-tag"><Check size={13} /> Activo</span>
        </div>
      </main>
      <Sheet open={!!confirm} onClose={() => setConfirm(null)} tone="center">
        {confirm && (
          <div className="dialog">
            <Illustration tone="orange"><Trash2 size={28} /></Illustration>
            <h3>¿Eliminar esta guía?</h3>
            <p>Liberarás {confirm.sizeMb} MB. Tus avistamientos se conservan en la bitácora.</p>
            <button className="btn btn--danger" onClick={() => {
              update((s) => ({ ...s, downloads: { ...s.downloads, [confirm.id]: false } }));
              notify("Guía eliminada del teléfono");
              setConfirm(null);
            }}>Eliminar guía</button>
            <button className="btn btn--ghost" onClick={() => setConfirm(null)}>Cancelar</button>
          </div>
        )}
      </Sheet>
    </div>
  );
}
